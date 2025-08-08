#!/usr/bin/env python3
import asyncio
import aiohttp
import time
import json
from datetime import datetime
from typing import List, Dict, Tuple
import sys
from collections import defaultdict

class ConcurrencyTester:
    def __init__(self, base_url: str = "http://localhost:3000"):
        self.base_url = base_url
        self.test_url = "https://irys.xyz/faucet"
        self.results = defaultdict(list)
        
    async def make_request(self, session: aiohttp.ClientSession, request_id: int) -> Dict:
        """Make a single request and return the result"""
        start_time = time.time()
        try:
            payload = {
                "type": "cftoken",
                "websiteUrl": self.test_url,
                "websiteKey": "0x4AAAAAAA6vnrvBCtS4FAl-",
                "timeout": 30000
            }
            
            async with session.post(f"{self.base_url}/", json=payload, timeout=35) as response:
                end_time = time.time()
                duration = end_time - start_time
                
                if response.status == 200:
                    data = await response.json()
                    return {
                        "id": request_id,
                        "success": data.get("success", False),
                        "status": response.status,
                        "duration": duration,
                        "timestamp": datetime.now().isoformat(),
                        "has_token": bool(data.get("data", {}).get("token")),
                        "has_response": bool(data.get("data"))
                    }
                else:
                    text = await response.text()
                    return {
                        "id": request_id,
                        "success": False,
                        "status": response.status,
                        "duration": duration,
                        "timestamp": datetime.now().isoformat(),
                        "error": text[:200]
                    }
                    
        except asyncio.TimeoutError:
            return {
                "id": request_id,
                "success": False,
                "status": "timeout",
                "duration": time.time() - start_time,
                "timestamp": datetime.now().isoformat(),
                "error": "Request timeout"
            }
        except Exception as e:
            return {
                "id": request_id,
                "success": False,
                "status": "error",
                "duration": time.time() - start_time,
                "timestamp": datetime.now().isoformat(),
                "error": str(e)
            }
    
    async def run_concurrent_test(self, concurrency: int, delay_between_requests: float = 0.1) -> Tuple[bool, Dict]:
        """Run concurrent requests with optional delay between starts"""
        print(f"\n{'='*60}")
        print(f"Starting {concurrency} concurrent requests test")
        print(f"Target URL: {self.test_url}")
        print(f"Delay between request starts: {delay_between_requests}s")
        print(f"{'='*60}")
        
        async with aiohttp.ClientSession() as session:
            tasks = []
            
            # Create tasks with delays
            for i in range(concurrency):
                # Add delay between starting requests
                if i > 0:
                    await asyncio.sleep(delay_between_requests)
                
                task = self.make_request(session, i + 1)
                tasks.append(task)
                
                # Show progress
                if (i + 1) % 10 == 0:
                    print(f"  Started {i + 1}/{concurrency} requests...")
            
            print(f"\n  All {concurrency} requests started, waiting for responses...")
            
            # Wait for all tasks to complete
            start_time = time.time()
            results = await asyncio.gather(*tasks)
            total_time = time.time() - start_time
            
            # Analyze results
            successful = [r for r in results if r["success"]]
            failed = [r for r in results if not r["success"]]
            
            # Calculate statistics
            success_rate = (len(successful) / len(results)) * 100
            
            avg_duration = 0
            min_duration = float('inf')
            max_duration = 0
            
            if successful:
                durations = [r["duration"] for r in successful]
                avg_duration = sum(durations) / len(durations)
                min_duration = min(durations)
                max_duration = max(durations)
            
            # Prepare summary
            summary = {
                "concurrency": concurrency,
                "total_requests": len(results),
                "successful": len(successful),
                "failed": len(failed),
                "success_rate": success_rate,
                "total_time": total_time,
                "avg_duration": avg_duration,
                "min_duration": min_duration if min_duration != float('inf') else 0,
                "max_duration": max_duration,
                "requests_per_second": len(results) / total_time if total_time > 0 else 0
            }
            
            # Store results
            self.results[concurrency] = {
                "summary": summary,
                "details": results
            }
            
            # Print summary
            self.print_summary(summary, failed)
            
            # Determine if test passed (>50% success rate)
            test_passed = success_rate >= 50
            
            return test_passed, summary
    
    def print_summary(self, summary: Dict, failed: List[Dict]):
        """Print test summary"""
        print(f"\n{'='*60}")
        print(f"Test Results for {summary['concurrency']} Concurrent Requests:")
        print(f"{'='*60}")
        print(f"  Total Requests:     {summary['total_requests']}")
        print(f"  Successful:         {summary['successful']} ({summary['success_rate']:.1f}%)")
        print(f"  Failed:             {summary['failed']}")
        print(f"  Total Time:         {summary['total_time']:.2f}s")
        print(f"  Requests/Second:    {summary['requests_per_second']:.2f}")
        
        if summary['successful'] > 0:
            print(f"\n  Response Times (successful requests):")
            print(f"    Average:          {summary['avg_duration']:.2f}s")
            print(f"    Min:              {summary['min_duration']:.2f}s")
            print(f"    Max:              {summary['max_duration']:.2f}s")
        
        if failed:
            print(f"\n  Failed Requests Details:")
            error_counts = defaultdict(int)
            for f in failed:
                error_type = f.get('error', 'Unknown error')[:50]
                error_counts[error_type] += 1
            
            for error, count in error_counts.items():
                print(f"    - {error}: {count} times")
    
    async def run_progressive_test(self):
        """Run progressive concurrency tests"""
        test_levels = [10, 20, 30, 40, 50, 60, 70, 80]
        
        print("\n" + "="*60)
        print("PROGRESSIVE CONCURRENCY TEST (OPTIMIZED)")
        print("="*60)
        print(f"Test levels: {test_levels}")
        print(f"Each level must achieve ≥50% success rate to proceed")
        
        for level in test_levels:
            # Add delay between test levels
            if level != test_levels[0]:
                print(f"\n⏳ Waiting 5 seconds before next test level...")
                await asyncio.sleep(5)
            
            # Calculate delay between requests based on concurrency level
            if level <= 10:
                delay = 0.2  # 200ms between requests for low concurrency
            elif level <= 30:
                delay = 0.1  # 100ms for medium
            elif level <= 50:
                delay = 0.05  # 50ms for higher
            else:
                delay = 0.03  # 30ms for highest
            
            test_passed, summary = await self.run_concurrent_test(level, delay)
            
            if not test_passed:
                print(f"\n❌ Test failed at {level} concurrent requests (success rate: {summary['success_rate']:.1f}%)")
                print(f"⚠️  Stopping progressive test. Maximum stable concurrency: {test_levels[test_levels.index(level) - 1] if level != test_levels[0] else 0}")
                break
            else:
                print(f"\n✅ Test passed at {level} concurrent requests!")
                
                if level == test_levels[-1]:
                    print(f"\n🎉 All concurrency levels passed successfully!")
        
        # Print final summary
        self.print_final_summary()
    
    def print_final_summary(self):
        """Print overall test summary"""
        print("\n" + "="*60)
        print("OVERALL TEST SUMMARY")
        print("="*60)
        
        for concurrency, data in sorted(self.results.items()):
            summary = data["summary"]
            status = "✅ PASS" if summary["success_rate"] >= 50 else "❌ FAIL"
            print(f"\n{concurrency} Concurrent Requests: {status}")
            print(f"  Success Rate: {summary['success_rate']:.1f}%")
            print(f"  Avg Response: {summary['avg_duration']:.2f}s")
            print(f"  Throughput:   {summary['requests_per_second']:.2f} req/s")
        
        # Save results to file
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        filename = f"concurrency_test_results_{timestamp}.json"
        
        with open(filename, 'w') as f:
            json.dump(self.results, f, indent=2, default=str)
        
        print(f"\n📊 Detailed results saved to: {filename}")

async def main():
    # Check if server is running
    try:
        async with aiohttp.ClientSession() as session:
            async with session.get("http://localhost:3000/api/monitor", timeout=2) as response:
                if response.status != 200:
                    print("❌ Server is not responding properly. Please ensure the service is running.")
                    return
    except:
        print("❌ Cannot connect to server at http://localhost:3000")
        print("Please start the service first with: ./start.sh")
        return
    
    tester = ConcurrencyTester()
    await tester.run_progressive_test()

if __name__ == "__main__":
    print("🚀 Starting CF-Clearance Hybrid Architecture Concurrency Test")
    asyncio.run(main())