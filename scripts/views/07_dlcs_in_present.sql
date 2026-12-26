SELECT
    dlc.id,
    dlc.title,
    dlc."videoId",
    dlc."playlistId",
    dlc."releaseDate",
    dlc.duration,
    dlc.platform,
    dlc.parent_game,
    dlc.parent_availableAt,
    dlc.parent_endAt,
    dlc.parent_availability_status,
    dlc.availableAt,
    dlc.endAt,
    dlc.availability_status
FROM main.dlcs_full AS dlc
WHERE dlc.availability_status IN (
    'unscheduled',
    'present',
    'past'
)
AND dlc.parent_availability_status IN (
    'unscheduled',
    'present',
    'past'
)
ORDER BY
    dlc.title ASC,
    dlc."releaseDate" ASC,
    dlc.duration ASC;