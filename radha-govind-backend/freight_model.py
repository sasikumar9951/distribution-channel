import sys
import json

# Scope Logic: Data Modelling for freight cost estimation
def calculate_cost(distance, vehicle_type):
    # Base Rates per Km (Data Model values)
    rates = {
        "Standard Truck": 50,
        "Container": 80,
        "Trailer": 100,
        "Mini Truck": 35
    }

    # Default to 50 if vehicle type not found
    base_rate = rates.get(vehicle_type, 50)
    
    # 1. Base Cost Calculation
    base_cost = distance * base_rate
    
    # 2. Add 'Complexity' (e.g., Fuel Surcharge, Driver Allowance)
    # Scope document requirement: Use Python for estimation
    fuel_surcharge_percentage = 0.10  # 10% extra for fuel fluctuation
    driver_allowance = 500 # Flat fee logic
    
    if distance > 500:
        driver_allowance = 1000 # Long distance allowance

    total_cost = (base_cost * (1 + fuel_surcharge_percentage)) + driver_allowance

    # 3. Calculate PMT (Per Metric Ton)
    # Define payload capacity per vehicle type
    payloads = {
        "Standard Truck": 25,
        "Container": 25,
        "Trailer": 30,
        "Mini Truck": 1.5
    }
    payload_tons = payloads.get(vehicle_type, 25)
    pmt_cost = round(total_cost / payload_tons, 2)

    return {
        "vehicle": vehicle_type,
        "distance_km": distance,
        "base_rate": base_rate,
        "fuel_surcharge_amount": base_cost * fuel_surcharge_percentage,
        "driver_allowance": driver_allowance,
        "payload_tons": payload_tons,
        "estimated_cost": round(total_cost, 2),
        "pmt_cost": pmt_cost
    }

if __name__ == "__main__":
    try:
        # Node.js la irundhu varura arguments (distance, vehicle)
        # sys.argv[0] is script name, [1] is distance, [2] is vehicle
        if len(sys.argv) < 3:
            print(json.dumps({"error": "Missing arguments"}))
            sys.exit(1)

        distance_input = float(sys.argv[1])
        vehicle_input = sys.argv[2]
        
        result = calculate_cost(distance_input, vehicle_input)
        
        # Result-a JSON string ah print panna, Node.js adha eduthukum
        print(json.dumps(result))

    except Exception as e:
        print(json.dumps({"error": str(e)}))