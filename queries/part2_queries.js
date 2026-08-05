// Підключаємось до бази даних
db = db.getSiblingDB("spotify");

print("=========================================");
print("ЗАВДАННЯ 1: Треки для вечірки");
print("=========================================");
// danceability > 0.7, energy > 0.7, duration_ms: 180000-300000
const partyTracks = db.tracks.find({
    "audio_features.danceability": { $gt: 0.7 },
    "audio_features.energy": { $gt: 0.7 },
    duration_ms: { $gte: 180000, $lte: 300000 }
}).projection({ 
    _id: 0, track_name: 1, artists: 1, 
    "audio_features.danceability": 1, "audio_features.energy": 1 
}).limit(3).toArray();

print("Знайдено треків для вечірки (приклад 3 шт):");
printjson(partyTracks);
print(`Загальна кількість таких треків: ${db.tracks.countDocuments({
    "audio_features.danceability": { $gt: 0.7 },
    "audio_features.energy": { $gt: 0.7 },
    duration_ms: { $gte: 180000, $lte: 300000 }
})}\n`);


print("=========================================");
print("ЗАВДАННЯ 2: Виконавці, у яких усі треки популярні");
print("=========================================");
// Розгортаємо артистів -> Групуємо за артистом -> Фільтруємо (>= 3 треків, min_pop >= 60) -> Сортуємо
const popularArtists = db.tracks.aggregate([
    { $unwind: "$artists" },
    {
        $group: {
            _id: "$artists",
            track_count: { $sum: 1 },
            min_pop: { $min: "$popularity" },
            avg_pop: { $avg: "$popularity" }
        }
    },
    {
        $match: {
            track_count: { $gte: 3 },
            min_pop: { $gte: 60 }
        }
    },
    {
        $project: {
            _id: 0,
            artist: "$_id",
            track_count: 1,
            min_pop: 1,
            avg_pop: { $round: ["$avg_pop", 1] } // Точність до одного знака
        }
    },
    { $sort: { avg_pop: -1, track_count: -1 } },
    { $limit: 20 }
]).toArray();

printjson(popularArtists);


print("\n=========================================");
print("ЗАВДАННЯ 3: Нетипові треки (високий темп для свого жанру)");
print("=========================================");
// Використовуємо $setWindowFields для обчислення середнього та відхилення по жанрах без втрати початкових документів
const outlierTracks = db.tracks.aggregate([
    {
        $setWindowFields: {
            partitionBy: "$track_genre",
            output: {
                avg_tempo: { $avg: "$audio_features.tempo" },
                stdDev_tempo: { $stdDevPop: "$audio_features.tempo" }
            }
        }
    },
    {
        $addFields: {
            // outlier_threshold = avg_tempo + (2 * stdDev_tempo)
            outlier_threshold: { 
                $add: ["$avg_tempo", { $multiply: [2, "$stdDev_tempo"] }] 
            }
        }
    },
    {
        // Відбираємо треки, де tempo > outlier_threshold
        $match: {
            $expr: { $gt: ["$audio_features.tempo", "$outlier_threshold"] }
        }
    },
    {
        // Формуємо фінальну структуру документа за жанрами
        $group: {
            _id: "$track_genre",
            avg_tempo: { $first: "$avg_tempo" },
            outlier_threshold: { $first: "$outlier_threshold" },
            outlier_tracks: {
                $push: {
                    _id: "$_id",
                    track_name: "$track_name",
                    popularity: "$popularity",
                    artists: "$artists",
                    audio_features: { tempo: "$audio_features.tempo" }
                }
            }
        }
    },
    {
        $project: {
            _id: 0,
            genre: "$_id",
            avg_tempo: { $round: ["$avg_tempo", 3] },
            outlier_threshold: { $round: ["$outlier_threshold", 3] },
            outlier_tracks: 1
        }
    },
    { $limit: 2 } // Виводимо 2 жанри для прикладу, щоб не перевантажувати термінал
]).toArray();

printjson(outlierTracks);


print("\n=========================================");
print("ЗАВДАННЯ 4: Треки для фонової роботи");
print("=========================================");
// loudness < -10, speechiness < 0.1, instrumentalness > 0.5, explicit: false
const backgroundTracks = db.tracks.find({
    "audio_features.loudness": { $lt: -10 },
    "audio_features.speechiness": { $lt: 0.1 },
    "audio_features.instrumentalness": { $gt: 0.5 },
    explicit: false
}).projection({ 
    _id: 0, track_name: 1, artists: 1, explicit: 1,
    "audio_features.loudness": 1, 
    "audio_features.instrumentalness": 1 
}).limit(3).toArray();

print("Знайдено треків для фонової роботи (приклад 3 шт):");
printjson(backgroundTracks);
print(`Загальна кількість фонових треків: ${db.tracks.countDocuments({
    "audio_features.loudness": { $lt: -10 },
    "audio_features.speechiness": { $lt: 0.1 },
    "audio_features.instrumentalness": { $gt: 0.5 },
    explicit: false
})}\n`);