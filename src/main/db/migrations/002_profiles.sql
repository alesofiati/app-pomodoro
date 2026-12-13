-- Perfis Estudo e Trabalho (#9).

-- Toda sessão passa a guardar o perfil; as que já existiam eram do único
-- perfil que havia, que vira Estudo. O DEFAULT só existe para o ADD COLUMN:
-- o app sempre grava o perfil.
ALTER TABLE sessions ADD COLUMN profile TEXT NOT NULL DEFAULT 'study'
  CHECK (profile IN ('study','work'));
CREATE INDEX idx_sessions_profile_date ON sessions(profile, local_date, mode, status);

-- Os tempos salvos viram o bloco do perfil Estudo. Valor corrompido fica de
-- fora (json() falharia e travaria a migration) e cai no padrão.
INSERT INTO settings (key, value)
SELECT 'profile.study', json_group_object(key, json(value))
FROM settings
WHERE key IN ('focusMin','shortBreakMin','longBreakMin','longBreakEvery')
  AND json_valid(value)
HAVING COUNT(*) > 0;

DELETE FROM settings
WHERE key IN ('focusMin','shortBreakMin','longBreakMin','longBreakEvery');
