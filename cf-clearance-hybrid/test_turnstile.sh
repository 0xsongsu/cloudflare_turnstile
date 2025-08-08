#!/bin/bash

echo "Testing Turnstile min mode..."
echo "================================"

curl -X POST http://localhost:3000/ \
  -H "Content-Type: application/json" \
  -d '{
    "type": "cftoken",
    "websiteUrl": "https://irys.xyz/faucet", 
    "websiteKey": "0x4AAAAAAAiuy7MkQOJyTNvg",
    "timeout": 60000
  }' -v

echo ""
echo "================================"
echo "Test completed"