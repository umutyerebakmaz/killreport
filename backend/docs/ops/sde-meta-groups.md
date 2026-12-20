# Importing Ship Tiers from the SDE

Runbook for filling `types.meta_group_id`, which the ship tier corner and badge
(`ShipImage`) are drawn from.

Static data, so no systemd timer runs it. Run it by hand **after every EVE
release that adds ships**. The script is
[`../../src/scripts/import-sde-meta-groups.ts`](../../src/scripts/import-sde-meta-groups.ts);
the decision to keep it out of the types worker is option C in
[`../../../docs/superpowers/specs/2026-12-18-ship-image-design.md`](../../../docs/superpowers/specs/2026-12-18-ship-image-design.md).

Every command runs from the repo root.

---

## Why the SDE

ESI's type endpoint has no meta group, and the `metaGroupID` dogma attribute
(1692) it sends is missing on about 30% of faction hulls. Without the SDE those
hulls draw as Tech I. CCP's Static Data Export carries `metaGroupID` on every
type that has one, in `types.jsonl`.

## After an EVE release

1. **Let the new types arrive first.** The import only updates rows already
   in `types`; it never inserts one. New hulls come in through the types queue
   or `yarn scan:entities:rs` once a killmail names them.
2. **Run the import:**

   ```bash
   yarn workspace backend sde:meta-groups
   ```

   It downloads the latest JSONL archive from `developers.eveonline.com` into
   the system temp directory (`TMPDIR`, then `TEMP`, then `/tmp`) and pipes
   `types.jsonl` into the script.

3. **Read the last log line**, `updated meta_group_id on N types`. Only changed
   rows are written, so a re-run with nothing new reports 0.

Nothing else to clear: the script deletes the `type:detail:<id>` Redis entry of
every type it changed, by name, without a pattern scan.
