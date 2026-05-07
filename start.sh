#!/bin/bash

echo "🚀 Starting FogWatch Dashboard..."

# Kill anything on ports 5000 and 3000
lsof -ti:5000 | xargs kill -9 2>/dev/null
lsof -ti:3000 | xargs kill -9 2>/dev/null

# Start Python backend
echo "⚙️  Starting simulation server..."
sudo python3 ~/ifogsim_project/simulation/server.py &

# Wait a second
sleep 1

# Start dashboard
echo "📊 Starting dashboard..."
cd ~/ifogsim_project && npx serve . &

sleep 2

echo ""
echo "✅ Everything is running!"
echo "👉 Open http://localhost:3000 in your browser"
echo ""
echo "Press Ctrl+C to stop everything"

# Keep script running
wait
