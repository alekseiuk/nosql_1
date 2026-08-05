import os
import pandas as pd
from pymongo import MongoClient
from tqdm import tqdm
from dotenv import load_dotenv

def main():
    load_dotenv()
    
    MONGO_URI = os.getenv("MONGO_URI")
    if not MONGO_URI:
        raise ValueError("MONGO_URI не знайдено у файлі .env")

    DB_NAME = "spotify"
    CSV_PATH = "dataset.csv"
    BATCH_SIZE = 1000

    print("Підключення до бази даних...")
    client = MongoClient(MONGO_URI)
    db = client[DB_NAME]
    collection = db["tracks_raw"]

    # Ідемпотентність: видаляємо колекцію, якщо вона вже існує
    collection.drop()

    print(f"Читання файлу {CSV_PATH}...")
    df = pd.read_csv(CSV_PATH)

    # Видаляємо зайву колонку з індексами, якщо вона є
    df = df.drop(columns=["Unnamed: 0"], errors="ignore")
    
    # 1. Приведення типів
    df["explicit"] = df["explicit"].astype(bool)

    int_cols = ["popularity", "duration_ms", "key", "mode", "time_signature"]
    for col in int_cols:
        df[col] = df[col].astype(int)

    float_cols = [
        "danceability", "energy", "loudness", "speechiness",
        "acousticness", "instrumentalness", "liveness",
        "valence", "tempo"
    ]
    for col in float_cols:
        df[col] = df[col].astype(float)

    # 2. Очищення даних (видаляємо рядки без артиста або назви)
    query = df["artists"].isna() | df["track_name"].isna()
    records = df[~query].to_dict("records")
    
    print(f"Завантажуємо {len(records)} валідних треків батчами по {BATCH_SIZE}...")

    # 3. Завантаження батчами
    for i in tqdm(range(0, len(records), BATCH_SIZE)):
        collection.insert_many(records[i : i + BATCH_SIZE])

    # 4. Перевірка результату
    print(f"\n✅ Завантажено документів: {collection.count_documents({})}")
    print("Приклад документа:")
    print(collection.find_one())

if __name__ == "__main__":
    main()