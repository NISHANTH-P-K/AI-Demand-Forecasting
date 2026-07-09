from flask import Flask, jsonify, request
from flask_cors import CORS
from pymongo import MongoClient
from datetime import datetime
import random

app = Flask(__name__)
CORS(app)  # Enable CORS for the frontend

# MongoDB Connection
# Ensure MongoDB is running locally on port 27017
client = MongoClient('mongodb://localhost:27017/')
db = client['smart_super_db']

# Collections
products_col = db['products']
transfers_col = db['transfers']

# --- DATA SEEDING (RUN ONCE) ---
def seed_data():
    if products_col.count_documents({}) == 0:
        print("Seeding Database...")
        showrooms = ["Main Street", "West End", "Mall Plaza", "North Station"]
        seed_products = [
            {"id": "P001", "name": "Lux Soap Rose", "category": "Soap", "price": 2.50},
            {"id": "P002", "name": "Dove Beauty Bar", "category": "Soap", "price": 3.00},
            {"id": "P003", "name": "Lipstick Red", "category": "Cosmetics", "price": 15.00},
            {"id": "P004", "name": "Face Cream", "category": "Cosmetics", "price": 25.00},
            {"id": "P005", "name": "Running Shoes", "category": "Shoes", "price": 55.00},
            {"id": "P006", "name": "Sneakers High", "category": "Shoes", "price": 70.00},
            {"id": "P007", "name": "Rice (1kg)", "category": "Food", "price": 1.20},
            {"id": "P008", "name": "Pasta (500g)", "category": "Food", "price": 1.50},
            {"id": "P009", "name": "Wired Mouse", "category": "Electronics", "price": 10.00},
            {"id": "P010", "name": "USB Cable", "category": "Electronics", "price": 8.00},
            {"id": "P011", "name": "Lux Soap Rose", "category": "Soap", "price": 1.50},
            {"id": "P012", "name": "Dove Beauty Bar", "category": "Soap", "price": 1.50},
            {"id": "P013", "name": "Lipstick Red", "category": "Cosmetics", "price": 7.50},
            {"id": "P014", "name": "Face Cream", "category": "Cosmetics", "price": 12.50},
            {"id": "P015", "name": "Running Shoes", "category": "Shoes", "price": 30.00},
            {"id": "P016", "name": "Sneakers High", "category": "Shoes", "price": 35.00},
            {"id": "P017", "name": "Rice (1kg)", "category": "Food", "price": 1.0},
            {"id": "P018", "name": "Pasta (500g)", "category": "Food", "price": 2.50},
            {"id": "P019", "name": "Wired Mouse", "category": "Electronics", "price": 5.00},
            {"id": "P020", "name": "USB Cable", "category": "Electronics", "price": 4.00},
        ]

        for prod in seed_products:
            for room in showrooms:
                stock = random.randint(10, 2000)
                orders = random.randint(0, 500)
                sku = f"{prod['id']}-{room[:3].upper()}"
                # Generate fake history
                sales_history = [random.randint(5, 20) for _ in range(30)]
                
                item = {
                    **prod,
                    "showroom": room,
                    "stock": stock,
                    "orders": orders,
                    "sku": sku,
                    "sales_history": sales_history
                }
                products_col.insert_one(item)
    else:
        print("Database already seeded.")

# --- ROUTES ---

@app.route('/api/inventory', methods=['GET'])
def get_inventory():
    items = list(products_col.find({}, {'_id': 0}))
    return jsonify(items)

@app.route('/api/bill', methods=['POST'])
def post_bill():
    data = request.json
    cart_items = data.get('items', [])
    total = 0
    
    for item in cart_items:
        sku = item['sku']
        qty = item['qty']
        
        # Update Database
        prod = products_col.find_one({'sku': sku})
        if prod:
            new_stock = prod['stock'] - qty
            new_orders = prod['orders'] + qty
            new_hist = prod['sales_history']
            new_hist.append(qty)
            if len(new_hist) > 30: new_hist.pop(0) # Keep last 30 days
            
            products_col.update_one(
                {'sku': sku},
                {'$set': {'stock': new_stock, 'orders': new_orders, 'sales_history': new_hist}}
            )
            total += item['price'] * qty

    return jsonify({'success': True, 'total': total})

@app.route('/api/transfer', methods=['POST'])
def create_transfer():
    req = request.json
    req['id'] = f"TR-{datetime.now().timestamp()}"
    req['status'] = 'Pending'
    transfers_col.insert_one(req)
    return jsonify({'success': True})

@app.route('/api/transfer/approve', methods=['POST'])
def approve_transfer():
    data = request.json
    transfer_id = data.get('id')
    
    transfer = transfers_col.find_one({'id': transfer_id})
    if not transfer:
        return jsonify({'success': False, 'msg': 'Transfer not found'})
    
    # Check Source Stock
    source_prod = products_col.find_one({'sku': transfer['sku']})
    if source_prod['stock'] < transfer['qty']:
        return jsonify({'success': False, 'msg': 'Insufficient stock at source'})

    # Execute Transfer
    products_col.update_one({'sku': transfer['sku']}, {'$inc': {'stock': -transfer['qty']}})
    dest_prod = products_col.find_one({'id': transfer['productId'], 'showroom': transfer['destination']})
    products_col.update_one({'sku': dest_prod['sku']}, {'$inc': {'stock': transfer['qty']}})
    
    transfers_col.update_one({'id': transfer_id}, {'$set': {'status': 'Approved'}})
    return jsonify({'success': True})

@app.route('/api/forecast', methods=['POST'])
def get_forecast():
    data = request.json
    pid = data.get('product_id')
    
    # Find one instance of the product to get history
    prod = products_col.find_one({'id': pid})
    if not prod:
        return jsonify({'error': 'Product not found'})

    history = prod.get('sales_history', [])
    if not history: history = [10]*30
    
    # Simple AI Simulation (Replacing Prophet for demo simplicity in pure python)
    # In production, you would use: from fbprophet import Prophet
    last_val = history[-1]
    trend = 1.1 if random.random() > 0.4 else 0.9
    prediction = []
    val = last_val
    
    for _ in range(14):
        val = val * trend + (random.random() * 5 - 2.5)
        prediction.append(max(0, int(val)))
        
    return jsonify({'historical': history, 'prediction': prediction})

if __name__ == '__main__':
    seed_data()
    app.run(debug=True, port=5000)