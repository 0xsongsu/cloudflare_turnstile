#!/usr/bin/env python3
"""Test script for CF Clearance Hybrid System"""

import asyncio
import aiohttp
import json
import time

async def test_api():
    """Test the hybrid API"""
    
    base_url = "http://localhost:3000"
    
    # Test cases
    tests = [
        {
            "name": "Health Check",
            "method": "GET",
            "endpoint": "/health",
            "data": None
        },
        {
            "name": "CF5s Test",
            "method": "POST",
            "endpoint": "/",
            "data": {
                "type": "cf5s",
                "websiteUrl": "https://nowsecure.nl",
                "timeout": 30000
            }
        },
        {
            "name": "Turnstile Test",
            "method": "POST",
            "endpoint": "/",
            "data": {
                "type": "cftoken",
                "websiteUrl": "https://irys.xyz/faucet",
                "websiteKey": "0x4AAAAAAAiuy7MkQOJyTNvg",
                "timeout": 60000
            }
        }
    ]
    
    async with aiohttp.ClientSession() as session:
        for test in tests:
            print(f"\n{'='*50}")
            print(f"Testing: {test['name']}")
            print(f"{'='*50}")
            
            url = base_url + test['endpoint']
            
            try:
                if test['method'] == 'GET':
                    async with session.get(url) as response:
                        result = await response.json()
                        print(f"✅ Status: {response.status}")
                        print(f"Response: {json.dumps(result, indent=2)}")
                else:
                    async with session.post(
                        url, 
                        json=test['data'],
                        timeout=aiohttp.ClientTimeout(total=90)
                    ) as response:
                        result = await response.json()
                        if response.status == 200:
                            print(f"✅ Success!")
                            if 'data' in result:
                                # Show partial token/cookie
                                if 'token' in result['data']:
                                    print(f"Token: {result['data']['token'][:50]}...")
                                elif 'cf_clearance' in result['data']:
                                    print(f"Cookie: {result['data']['cf_clearance'][:30]}...")
                        else:
                            print(f"❌ Failed with status {response.status}")
                            print(f"Error: {json.dumps(result, indent=2)}")
                            
            except asyncio.TimeoutError:
                print(f"❌ Request timed out")
            except Exception as e:
                print(f"❌ Error: {e}")
            
            await asyncio.sleep(2)  # Wait between tests

async def test_monitoring():
    """Test monitoring endpoints"""
    
    base_url = "http://localhost:3000"
    endpoints = [
        "/api/monitor",
        "/api/workers",
        "/api/queue",
        "/api/performance"
    ]
    
    print(f"\n{'='*50}")
    print("Testing Monitoring Endpoints")
    print(f"{'='*50}")
    
    async with aiohttp.ClientSession() as session:
        for endpoint in endpoints:
            try:
                async with session.get(base_url + endpoint) as response:
                    if response.status == 200:
                        data = await response.json()
                        print(f"✅ {endpoint}: OK")
                        if 'workers' in data:
                            print(f"   Workers: {data['workers'].get('total', 0)}")
                        if 'queue' in data:
                            print(f"   Queue: {data.get('size', 0)}/{data.get('capacity', 0)}")
                    else:
                        print(f"❌ {endpoint}: Status {response.status}")
            except Exception as e:
                print(f"❌ {endpoint}: {e}")

async def main():
    print("🧪 CF Clearance Hybrid System Test Suite")
    print("="*50)
    
    # Wait for server to be ready
    print("Waiting for server to start...")
    await asyncio.sleep(3)
    
    # Run tests
    await test_monitoring()
    await test_api()
    
    print(f"\n{'='*50}")
    print("✅ Test suite completed")
    print(f"{'='*50}")

if __name__ == "__main__":
    asyncio.run(main())