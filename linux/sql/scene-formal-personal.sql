BEGIN;

-- Reuse the personal scene scope for formal villages while keeping the
-- existing project context and signed-in owner checks.
DO $migration$
DECLARE
  target regprocedure;
  definition text;
  old_predicate constant text := 'space.space_type = ''practice_personal''';
  new_predicate constant text := 'space.space_type in (''practice_personal'', ''formal_personal'')';
BEGIN
  target := 'public.scene_edit_create_project(uuid,uuid,text,text,text,bigint,jsonb,text)'::regprocedure;
  definition := pg_get_functiondef(target);
  IF strpos(definition, new_predicate) = 0 THEN
    IF strpos(definition, old_predicate) = 0 THEN
      RAISE EXCEPTION 'Unexpected scene project owner predicate in %', target;
    END IF;
    EXECUTE replace(definition, old_predicate, new_predicate);
  END IF;

  target := 'api_private.guard_semester_scene_project()'::regprocedure;
  definition := pg_get_functiondef(target);
  IF strpos(definition, 's.space_type in (''practice_personal'', ''formal_personal'')') = 0 THEN
    IF strpos(definition, 's.space_type=''practice_personal''') = 0 THEN
      RAISE EXCEPTION 'Unexpected semester scene owner predicate in %', target;
    END IF;
    EXECUTE replace(definition, 's.space_type=''practice_personal''',
      's.space_type in (''practice_personal'', ''formal_personal'')');
  END IF;
END
$migration$;

COMMIT;
