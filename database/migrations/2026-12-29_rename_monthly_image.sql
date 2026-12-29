-- Optional fallback: the application applies this idempotent data update on startup.
UPDATE spr_project
SET title = CASE WHEN title IN ('대문이미지만들기', '대문이미지 만들기', '대문이미지')
THEN '월간이미지' ELSE title END,
description = CASE WHEN description IN ('대문이미지만들기', '대문이미지 만들기', '대문이미지')
THEN '월간이미지' ELSE description END
WHERE slug = 'ydimage'
AND (title IN ('대문이미지만들기', '대문이미지 만들기', '대문이미지')
OR description IN ('대문이미지만들기', '대문이미지 만들기', '대문이미지'));
