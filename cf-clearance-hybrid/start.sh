#!/bin/bash

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}🚀 Starting CF Clearance Hybrid System${NC}"

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo -e "${RED}❌ Node.js is not installed${NC}"
    exit 1
fi

# Check if Go is installed
if ! command -v go &> /dev/null; then
    echo -e "${RED}❌ Go is not installed${NC}"
    exit 1
fi

# Install Node.js dependencies
echo -e "${YELLOW}📦 Installing Node.js dependencies...${NC}"
cd worker
npm install
cd ..

# Download Go dependencies
echo -e "${YELLOW}📦 Installing Go dependencies...${NC}"
cd orchestrator
go mod download
cd ..

# Start the orchestrator
echo -e "${GREEN}🎯 Starting orchestrator...${NC}"
cd orchestrator
go run main.go