#!/usr/bin/env python3
"""Turns a backup zip into SQL for an EMPTY database that already has all the migrations.
   python3 restore.py 2027-01-08_2000.zip > restore.sql     then run restore.sql as postgres, in one transaction."""
import json, sys, zipfile, collections
z = zipfile.ZipFile(sys.argv[1]); man = json.loads(z.read("manifest.json")); seen = collections.Counter()
print("begin;\nset local session_replication_role = replica;  -- no triggers and no order between tables")
# Rows that the migrations themselves added are replaced by the backed-up ones.
print("\n".join(f'delete from {t};' for t in man["tables"] if t.startswith("public.")))
for name in sorted(z.namelist()):
    if not name.endswith(".json") or name == "manifest.json": continue
    table = name.rsplit(".", 2)[0]; raw = z.read(name).decode("utf-8-sig"); rows = json.loads(json.loads(raw)[0]["j"])
    if not rows: continue
    seen[table] += len(rows); cols = ", ".join(f'"{c}"' for c in rows[0]); tag = "$mo3ed_backup$"
    data = json.dumps(rows, ensure_ascii=False); assert tag not in data
    print(f"insert into {table} ({cols}) overriding system value select {cols} from jsonb_populate_recordset(null::{table}, {tag}{data}{tag}::jsonb);")
print("""do $$ declare c record; begin
  for c in select table_name t, column_name n from information_schema.columns where table_schema = 'public' and is_identity = 'YES' loop
    execute format('select setval(pg_get_serial_sequence(%L, %L), coalesce((select max(%I) from public.%I), 0) + 1, false)', 'public.' || c.t, c.n, c.n, c.t);
  end loop;
  -- The sign-in service can't read a null in these columns, and a restored account has no codes waiting.
  for c in select column_name n from information_schema.columns where table_schema = 'auth' and table_name = 'users'
    and column_name in ('confirmation_token', 'recovery_token', 'email_change', 'email_change_token_new', 'email_change_token_current', 'phone_change', 'phone_change_token', 'reauthentication_token') loop
    execute format('update auth.users set %I = %L where %I is null', c.n, '', c.n);
  end loop;
  if exists (select 1 from information_schema.columns where table_schema = 'auth' and table_name = 'users' and column_name = 'instance_id') then
    update auth.users set instance_id = '00000000-0000-0000-0000-000000000000' where instance_id is null;
  end if;
end $$;
commit;""")
bad = {t: (n, seen[t]) for t, n in man["tables"].items() if n != seen[t]}
if bad: sys.exit(f"INCOMPLETE BACKUP (expected, found): {bad}")
print(f"{sum(seen.values())} rows in {len(seen)} tables, all complete", file=sys.stderr)
