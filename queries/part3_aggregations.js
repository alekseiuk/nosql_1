db = db.getSiblingDB("spotify");

print("=========================================");
print("ЗАВДАННЯ 1: Топ-10 виконавців за середньою популярністю (мінімум 5 треків)");
print("=========================================");
const topArtists = db.tracks.aggregate([
    // Розгортаємо масив артистів, щоб рахувати популярність для кожного окремо
    { $unwind: "$artists" },
    {
        $group: {
            _id: "$artists",
            track_count: { $sum: 1 },
            avg_popularity: { $avg: "$popularity" }
        }
    },
    // Залишаємо лише тих, у кого є хоча б 5 треків
    { $match: { track_count: { $gte: 5 } } },
    {
        $project: {
            _id: 0,
            artist: "$_id",
            track_count: 1,
            avg_popularity: { $round: ["$avg_popularity", 1] }
        }
    },
    // Сортуємо за середньою популярністю (за спаданням)
    { $sort: { avg_popularity: -1 } },
    { $limit: 10 }
]).toArray();

printjson(topArtists);


print("\n=========================================");
print("ЗАВДАННЯ 2: Розподіл треків за настроєм");
print("=========================================");
const moodDistribution = db.tracks.aggregate([
    {
        $project: {
            _id: 0,
            track_name: 1,
            // Визначаємо настрій через оператор $switch
            mood: {
                $switch: {
                    branches: [
                        { // високий valence + висока energy
                            case: { $and: [ { $gte: ["$audio_features.valence", 0.5] }, { $gte: ["$audio_features.energy", 0.5] } ] }, 
                            then: "happy" 
                        },
                        { // низький valence + висока energy
                            case: { $and: [ { $lt: ["$audio_features.valence", 0.5] }, { $gte: ["$audio_features.energy", 0.5] } ] }, 
                            then: "angry" 
                        },
                        { // високий valence + низька energy
                            case: { $and: [ { $gte: ["$audio_features.valence", 0.5] }, { $lt: ["$audio_features.energy", 0.5] } ] }, 
                            then: "calm" 
                        },
                        { // низький valence + низька energy
                            case: { $and: [ { $lt: ["$audio_features.valence", 0.5] }, { $lt: ["$audio_features.energy", 0.5] } ] }, 
                            then: "sad" 
                        }
                    ],
                    default: "unknown"
                }
            }
        }
    },
    // Групуємо за знайденим настроєм
    {
        $group: {
            _id: "$mood",
            track_count: { $sum: 1 }
        }
    },
    {
        $project: {
            _id: 0,
            mood: "$_id",
            track_count: 1
        }
    },
    { $sort: { track_count: -1 } }
]).toArray();

printjson(moodDistribution);


print("\n=========================================");
print("ЗАВДАННЯ 3: Найбільш «танцювальний» жанр");
print("=========================================");
const topDanceGenres = db.tracks.aggregate([
    {
        $group: {
            _id: "$track_genre",
            track_count: { $sum: 1 },
            avg_danceability: { $avg: "$audio_features.danceability" },
            avg_energy: { $avg: "$audio_features.energy" },
            avg_valence: { $avg: "$audio_features.valence" }
        }
    },
    // Фільтруємо жанри, в яких менше 100 треків (для стат. надійності)
    { $match: { track_count: { $gte: 100 } } },
    {
        $project: {
            _id: 0,
            genre: "$_id",
            track_count: 1,
            avg_danceability: { $round: ["$avg_danceability", 3] },
            avg_energy: { $round: ["$avg_energy", 3] },
            avg_valence: { $round: ["$avg_valence", 3] }
        }
    },
    // Сортуємо за танцювальністю
    { $sort: { avg_danceability: -1 } },
    { $limit: 10 } // Виводимо топ-10 для зручності читання
]).toArray();

printjson(topDanceGenres);