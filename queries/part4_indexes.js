db = db.getSiblingDB("spotify");

print("=========================================");
print("ЗАВДАННЯ 1: Аналіз запиту ДО індексування");
print("=========================================");
const query1 = {
    track_genre: "pop",
    "audio_features.danceability": { $gte: 0.7 }
};
const sort1 = { popularity: -1 };

// Використовуємо executionStats, щоб побачити реальний час та кількість просканованих документів
const explainBefore = db.tracks.find(query1).sort(sort1).explain("executionStats");
print("Стадія виконання (ДО): " + explainBefore.queryPlanner.winningPlan.stage);
if (explainBefore.queryPlanner.winningPlan.stage === "SORT") {
    print("  Вкладена стадія: " + explainBefore.queryPlanner.winningPlan.inputStage.stage);
}
print("Проскановано документів (totalDocsExamined): " + explainBefore.executionStats.totalDocsExamined);
print("Час виконання (мс): " + explainBefore.executionStats.executionTimeMillis);


print("\nСтворюємо складений індекс за правилом ESR (Equality, Sort, Range)...");
// 1. track_genre (Equality)
// 2. popularity (Sort)
// 3. audio_features.danceability (Range)
db.tracks.createIndex(
    { track_genre: 1, popularity: -1, "audio_features.danceability": 1 }, 
    { name: "idx_genre_pop_dance" }
);
print("✅ Індекс створено.");


print("\n=========================================");
print("ЗАВДАННЯ 1: Аналіз запиту ПІСЛЯ індексування");
print("=========================================");
const explainAfter = db.tracks.find(query1).sort(sort1).explain("executionStats");
print("Стадія виконання (ПІСЛЯ): " + explainAfter.queryPlanner.winningPlan.stage);
if (explainAfter.queryPlanner.winningPlan.inputStage) {
    print("  Вкладена стадія: " + explainAfter.queryPlanner.winningPlan.inputStage.stage);
}
print("Проскановано документів (totalDocsExamined): " + explainAfter.executionStats.totalDocsExamined);
print("Проскановано ключів індексу (totalKeysExamined): " + explainAfter.executionStats.totalKeysExamined);
print("Час виконання (мс): " + explainAfter.executionStats.executionTimeMillis);


print("\n=========================================");
print("ЗАВДАННЯ 2: Індекс для фонової музики");
print("=========================================");
print("Створюємо складений індекс для Завдання 2...");
// Equality: explicit, Range: instrumentalness & speechiness
db.tracks.createIndex(
    { explicit: 1, "audio_features.instrumentalness": 1, "audio_features.speechiness": 1 }, 
    { name: "idx_background_music" }
);
print("✅ Індекс створено.");

const query2 = {
    explicit: false,
    "audio_features.instrumentalness": { $gt: 0.5 },
    "audio_features.speechiness": { $lt: 0.1 }
};

const explainBg = db.tracks.find(query2).explain("executionStats");
print("\nПеревірка використання індексу (Завдання 2):");
print("Стадія виконання: " + explainBg.queryPlanner.winningPlan.stage);
if (explainBg.queryPlanner.winningPlan.inputStage) {
    print("  Вкладена стадія: " + explainBg.queryPlanner.winningPlan.inputStage.stage);
}
print("Проскановано ключів індексу: " + explainBg.executionStats.totalKeysExamined);