import dotenv from 'dotenv';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { createClient } from '@supabase/supabase-js';
import type { Scheme } from '../src/types.js';
import { hasSchemeImportChanged, mapSourceStatusToVerificationStatus } from '../src/catalogueImport.js';
import { mergeChecklistManifestData, prepareChecklistManifestForRefresh } from '../src/catalogueRefresh.js';
import { getSchemeImportConfig, loadImporterDotenv } from '../src/importerConfig.js';

const args = process.argv.slice(2);
const supportedArgs = new Set(['--refresh-checklists', '--local-only']);
if (args.some(arg => !supportedArgs.has(arg)) || new Set(args).size !== args.length) {
  throw new Error('Supported options: --refresh-checklists, --local-only');
}
const refreshChecklists = args.includes('--refresh-checklists');
const localOnly = args.includes('--local-only');
loadImporterDotenv(localOnly, {
  resolveEnvPath: () => existsSync(resolve(process.cwd(), '.env')) ? resolve(process.cwd(), '.env') : resolve(process.cwd(), '../.env'),
  config: path => { dotenv.config({ path }); },
});
const { url, secret } = getSchemeImportConfig(process.env, localOnly);

const sourcePath = resolve(process.cwd(), 'src/schemes.json');
const catalog = JSON.parse(readFileSync(sourcePath, 'utf8')) as Scheme[];
for (const scheme of catalog) {
  if (!scheme.id || !scheme.name || !scheme.officialUrl.startsWith('https://') || !scheme.sourceUrl.startsWith('https://') || !scheme.sourceName || !scheme.lastVerifiedAt) {
    throw new Error(`Scheme ${scheme.id || '(missing id)'} is missing required source metadata; import stopped without modifying the catalogue.`);
  }
}
const checklistManifests = refreshChecklists
  ? new Map(catalog.map(scheme => [
    scheme.id,
    prepareChecklistManifestForRefresh(scheme.documentChecklist),
  ]))
  : new Map();

const supabase = createClient(url, secret, { auth: { autoRefreshToken:false, persistSession:false, detectSessionInUrl:false } });
if (refreshChecklists) {
  const { data: existingRows, error: selectError } = await supabase
    .from('scheme_catalog')
    .select('id,data,updated_at')
    .in('id', catalog.map(scheme => scheme.id));
  if (selectError) throw new Error(`Checklist refresh could not read existing schemes: ${selectError.message}`);

  let updatedCount = 0;
  let unchangedCount = 0;
  let missingCount = 0;
  for (const scheme of catalog) {
    const row = existingRows?.find(existing => existing.id === scheme.id);
    if (!row) {
      missingCount += 1;
      continue;
    }
    const manifest = checklistManifests.get(scheme.id);
    if (!manifest) throw new Error(`Checklist manifest is unavailable for ${scheme.id}.`);
    const mergedData = mergeChecklistManifestData(row.data, manifest);
    if (isDeepStrictEqual(row.data.documentChecklist, manifest)) {
      unchangedCount += 1;
      continue;
    }
    const previousUpdatedAt = Date.parse(row.updated_at);
    if (!Number.isFinite(previousUpdatedAt)) {
      throw new Error(`Scheme ${scheme.id} has an invalid updated_at value; checklist refresh stopped.`);
    }
    const updatedAt = new Date(Math.max(Date.now(), previousUpdatedAt + 1)).toISOString();
    const { data: updatedRow, error: updateError } = await supabase
      .from('scheme_catalog')
      .update({ data: mergedData, updated_at: updatedAt })
      .eq('id', scheme.id)
      .eq('updated_at', row.updated_at)
      .select('id')
      .maybeSingle();
    if (updateError) throw new Error(`Checklist refresh failed for ${scheme.id}: ${updateError.message}`);
    if (!updatedRow) {
      throw new Error(`Scheme ${scheme.id} changed during checklist refresh; no update was applied.`);
    }
    updatedCount += 1;
  }
  console.log(`Checklist manifests refreshed: ${updatedCount} updated, ${unchangedCount} unchanged, ${missingCount} existing records skipped.`);
} else {
  const { data: existingRows, error: selectError } = await supabase
    .from('scheme_catalog')
    .select('id,data,source_url,last_verified_at,verification_status,updated_at')
    .in('id', catalog.map(scheme => scheme.id));
  if (selectError) throw new Error(`Import could not read existing schemes: ${selectError.message}`);

  const existingById = new Map((existingRows || []).map(row => [row.id, row]));
  const newRows = catalog.filter(scheme => !existingById.has(scheme.id)).map(scheme => ({
    id:scheme.id,
    data:scheme,
    verification_status:mapSourceStatusToVerificationStatus(scheme.status),
    source_url:scheme.sourceUrl,
    last_verified_at:scheme.lastVerifiedAt || null,
  }));
  if (newRows.length) {
    const { error } = await supabase.from('scheme_catalog').insert(newRows);
    if (error) throw new Error(`Import failed while adding new schemes: ${error.message}`);
  }

  let updatedCount = 0;
  let unchangedCount = 0;
  for (const scheme of catalog) {
    const existing = existingById.get(scheme.id);
    if (!existing) continue;
    const lastVerifiedAt = scheme.lastVerifiedAt || null;
    if (!hasSchemeImportChanged(existing, scheme)) {
      unchangedCount += 1;
      continue;
    }
    // Keep a reviewer-approved verification state. Importing fresh source data updates
    // the record timestamp, which lets the scanner notify matching users once per update.
    const { data: updatedRow, error } = await supabase.from('scheme_catalog')
      .update({ data:scheme, source_url:scheme.sourceUrl, last_verified_at:lastVerifiedAt })
      .eq('id', scheme.id)
      .eq('updated_at', existing.updated_at)
      .select('id')
      .maybeSingle();
    if (error) throw new Error(`Import failed while updating ${scheme.id}: ${error.message}`);
    if (!updatedRow) throw new Error(`Import stopped because ${scheme.id} changed concurrently; retry after reviewing the catalogue.`);
    updatedCount += 1;
  }
  console.log(`Scheme catalogue import complete: ${newRows.length} new, ${updatedCount} updated, ${unchangedCount} unchanged. Existing verification status was preserved.`);
}
