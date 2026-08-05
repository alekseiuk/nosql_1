// 1. Використовуємо базу spotify
db = db.getSiblingDB("spotify");

// Перед трансформацією видаляємо стару колекцію tracks, якщо вона існує
db.tracks.drop();

print("Починаємо трансформацію даних (Aggregation Pipeline)...");

const pipeline = [
    // 2. Проєкція полів
    // Залишаємо потрібні поля для аналізу, перейменовуємо artists у artists_raw.
    // Також явно прокидаємо аудіофічі, щоб використати їх на наступному етапі.
    {
        $project: {
            _id: 0, // Вимикаємо старий _id
            track_id: 1,
            track_name: 1,
            album_name: 1,
            explicit: 1,
            popularity: 1,
            duration_ms: 1,
            track_genre: 1,
            artists_raw: "$artists", // Зберігаємо вихідний рядок з артистами
            
            // Залишаємо аудіофічі для об'єднання у вкладений об'єкт
            danceability: 1, energy: 1, loudness: 1, speechiness: 1,
            acousticness: 1, instrumentalness: 1, liveness: 1,
            valence: 1, tempo: 1, key: 1, mode: 1, time_signature: 1
        }
    },
    
    // 3. Перетворення артистів та 4. Формування обчислюваних полів
    {
        $addFields: {
            // Розбиваємо рядок по ";" та очищаємо кожен елемент від пробілів
            artists: {
                $map: {
                    input: { $split: ["$artists_raw", ";"] },
                    as: "artist",
                    in: { $trim: { input: "$$artist" } }
                }
            },
            
            // Формуємо вкладений об'єкт audio_features
            audio_features: {
                danceability: "$danceability",
                energy: "$energy",
                loudness: "$loudness",
                speechiness: "$speechiness",
                acousticness: "$acousticness",
                instrumentalness: "$instrumentalness",
                liveness: "$liveness",
                valence: "$valence",
                tempo: "$tempo",
                key: "$key",
                mode: "$mode",
                time_signature: "$time_signature"
            },
            
            // Обчислюємо тривалість у секундах, округлену до 1 знака
            duration_sec: {
                $round: [ { $divide: ["$duration_ms", 1000] }, 1 ]
            },
            
            // Визначаємо рівень популярності (popularity_tier)
            popularity_tier: {
                $switch: {
                    branches: [
                        { case: { $gte: ["$popularity", 70] }, then: "high" },
                        { case: { $gte: ["$popularity", 40] }, then: "medium" }
                    ],
                    default: "low"
                }
            }
        }
    },
    
    // 5. Очищення зайвих полів
    // Видаляємо artists_raw та вихідні плоскі поля аудіохарактеристик
    {
        $unset: [
            "artists_raw",
            "danceability", "energy", "loudness", "speechiness",
            "acousticness", "instrumentalness", "liveness",
            "valence", "tempo", "key", "mode", "time_signature"
        ]
    },
    
    // 6. Збереження результату
    // Результат записується в нову колекцію 'tracks'
    {
        $out: "tracks"
    }
];

// Виконуємо пайплайн
db.tracks_raw.aggregate(pipeline);

// 7. Перевірка результату
const docCount = db.tracks.countDocuments({});
print("\n✅ Трансформацію завершено!");
print(`Кількість документів у колекції tracks: ${docCount}`);
print("Приклад нового документа:");
printjson(db.tracks.findOne());