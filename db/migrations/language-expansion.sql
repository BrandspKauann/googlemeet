-- Widen only language validation, existing rooms, participants and ciphertext stay intact.
ALTER TABLE ag_rooms DROP CONSTRAINT IF EXISTS ag_rooms_student_language_check;
ALTER TABLE ag_rooms ADD CONSTRAINT ag_rooms_student_language_check CHECK (student_language IN ('pt','en','es','zh','th','ru','ja','fr','ko','yue','hi','ar','bn','de','it','id','vi','tr','ur'));
ALTER TABLE ag_participants DROP CONSTRAINT IF EXISTS ag_participants_language_check;
ALTER TABLE ag_participants ADD CONSTRAINT ag_participants_language_check CHECK (language IN ('pt','en','es','zh','th','ru','ja','fr','ko','yue','hi','ar','bn','de','it','id','vi','tr','ur'));
