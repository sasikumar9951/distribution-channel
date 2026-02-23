#!/usr/bin/env python3
"""
Freight ML Trainer / Predictor

Usage:
  # Train model and save to model.joblib
  python freight_model_ml.py train

  # Predict using saved model (JSON output)
  python freight_model_ml.py predict --distance 120 --vehicle "Standard Truck" --fuel_price 90

This script will attempt to infer available columns from the `freight_list` table
and use sensible numeric features to train a RandomForestRegressor.
"""
import os
import sys
import json
import joblib
import argparse
import pandas as pd
import numpy as np
from dotenv import load_dotenv
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_absolute_error

import psycopg2
from sqlalchemy import create_engine

# Load .env file
load_dotenv()


DB_URL = os.environ.get("DATABASE_URL")
MODEL_PATH = os.path.join(os.path.dirname(__file__), "model.joblib")


def get_columns(engine):
    q = "SELECT column_name FROM information_schema.columns WHERE table_name = 'freight_list'"
    with engine.connect() as conn:
        result = conn.execute(__import__('sqlalchemy').text(q))
        return [r[0] for r in result.fetchall()]


def load_data(engine):
    cols = get_columns(engine)

    # Heuristic feature candidates
    cand_numeric = [c for c in cols if any(x in c.lower() for x in ("dist", "distance", "km", "fuel", "driver", "trip", "expense", "weight", "tonne", "amount", "price", "qty", "quantity"))]
    cand_cat = [c for c in cols if any(x in c.lower() for x in ("vehicle", "type", "vehicle_type", "vtype", "transport", "party", "items"))]

    # Try to find a target column (actual cost)
    target_candidates = [c for c in cols if any(x in c.lower() for x in ("pmt", "payment", "actual", "total", "cost", "charge", "amount", "price"))]

    if not target_candidates:
        raise RuntimeError("No candidate target column found in freight_list. Need a numeric cost column (pmt/payment/total_cost/charge).")

    # Pick the first suitable target that is numeric
    target = None
    for t in target_candidates:
        try:
            df_test = pd.read_sql(f"SELECT {t} FROM freight_list WHERE {t} IS NOT NULL LIMIT 5", engine)
            if pd.api.types.is_numeric_dtype(df_test[t]):
                target = t
                print(f"✓ Using target column: {target}")
                break
        except Exception as e:
            continue

    if target is None:
        raise RuntimeError("No numeric target column found among candidates: " + ",".join(target_candidates))

    # Build feature list: numeric candidates
    features = []
    for c in cand_numeric:
        if c != target:
            features.append(c)
    
    if not features:
        # If no obvious numeric features, use itemsQty if available
        if "itemsQty" in cols:
            features = ["itemsQty"]
        else:
            raise RuntimeError("No feature columns inferred from freight_list. Add numeric columns to train ML model.")

    # Read data
    cols_to_read = features + [target]
    # Quote column names to preserve case sensitivity in PostgreSQL
    quoted_cols = [f'"{c}"' for c in cols_to_read]
    sql = f"SELECT {', '.join(quoted_cols)} FROM freight_list WHERE \"{target}\" IS NOT NULL"
    df = pd.read_sql(sql, engine)
    # Rename columns back to original names for processing
    df.columns = cols_to_read

    # Drop rows with NaN target
    df = df.dropna(subset=[target])

    # Basic preprocessing
    X = df[features].copy()
    y = df[target].astype(float).copy()

    # Fill numeric NaNs
    for col in X.select_dtypes(include=[np.number]).columns:
        X[col] = X[col].fillna(X[col].median())

    print(f"✓ Loaded {len(X)} rows with {X.shape[1]} features")
    return X, y


def train_and_save():
    if not DB_URL:
        print(json.dumps({"error": "DATABASE_URL not set"}))
        sys.exit(1)

    engine = create_engine(DB_URL)
    print("🔎 Inspecting freight_list columns...")
    try:
        X, y = load_data(engine)
    except Exception as e:
        print(json.dumps({"error": str(e)}))
        sys.exit(1)

    print(f"🧮 Training on {len(X)} rows and {X.shape[1]} features...")
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
    model = RandomForestRegressor(n_estimators=100, random_state=42)
    model.fit(X_train, y_train)

    preds = model.predict(X_test)
    mae = mean_absolute_error(y_test, preds)
    print(f"✅ Training completed. MAE: {mae:.2f}")

    # Save model and feature columns
    joblib.dump({"model": model, "features": list(X.columns)}, MODEL_PATH)
    print(json.dumps({"status": "ok", "mae": mae, "model_path": MODEL_PATH}))


def predict_from_cli(args):
    if not os.path.exists(MODEL_PATH):
        print(json.dumps({"error": "Model not found. Train first with: python freight_model_ml.py train"}))
        sys.exit(1)

    data = joblib.load(MODEL_PATH)
    model = data["model"]
    features = data["features"]

    # Build single-row dataframe from args
    row = {}
    for f in features:
        # Try to fill numeric from args if present
        key = f.replace('-', '_')
        val = getattr(args, key, None)
        if val is None:
            row[f] = 0
        else:
            try:
                row[f] = float(val)
            except Exception:
                row[f] = val

    X = pd.DataFrame([row], columns=features)
    # Simple fill
    for col in X.select_dtypes(include=[np.number]).columns:
        X[col] = X[col].fillna(0)

    # If model has categorical dummies, missing columns need zeros
    for c in features:
        if c not in X.columns:
            X[c] = 0

    pred = model.predict(X)[0]
    print(json.dumps({"predicted_cost": float(pred)}))


def main():
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(dest="cmd")
    sub.add_parser("train")
    pred = sub.add_parser("predict")
    pred.add_argument("--distance", required=False)
    pred.add_argument("--vehicle", required=False)

    args = parser.parse_args()
    if args.cmd == "train":
        train_and_save()
    elif args.cmd == "predict":
        predict_from_cli(args)
    else:
        parser.print_help()


if __name__ == "__main__":
    main()
