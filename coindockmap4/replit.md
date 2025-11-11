# Ethereum Network Visualizer

## Overview

The Ethereum Network Visualizer (CoinDockMap) is a real-time blockchain data visualization dashboard that displays live Ethereum network activity. The application streams live blocks, transactions, and network metrics from the Ethereum mainnet using WebSocket connections, presenting the data through an interactive D3-based visualization interface.

The project was originally built as a 0x Mesh network visualizer but has been adapted to focus on Ethereum blockchain visualization, displaying real-time blocks, transactions, gas prices, and network statistics.

## Recent Changes

**November 10, 2024 - Replit Environment Setup:**
- Configured for Replit deployment with proper port management (frontend: 5000, backend: 4000)
- Implemented dynamic backend URL resolution for Replit's port-specific subdomain format
- Added INFURA_PROJECT_ID environment variable support via Replit Secrets
- Configured React dev server with DANGEROUSLY_DISABLE_HOST_CHECK for Replit proxy compatibility
- Set up workflow to run both backend and frontend concurrently
- Configured autoscale deployment for production publishing

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Technology Stack:**
- React 16.12 with TypeScript for UI components
- Styled Components for CSS-in-JS styling
- Vizceral library for network graph visualization
- D3.js libraries (@vx packages) for data visualization primitives
- React Spring for animations

**Component Structure:**
The application follows a component-based architecture with:
- `App.tsx` as the main orchestrator component managing state and WebSocket connections
- Reusable UI components (Card, Navigation, Footer) for layout
- Vizceral wrapper component for network graph rendering
- Rebass Box/Flex components for responsive layout

**State Management:**
- Uses React hooks (useState, useEffect, useInterval) for local state
- No global state management library (Redux/MobX) - relies on prop drilling and local state
- Real-time data updates through WebSocket event handlers

**Build System:**
- Create React App (react-scripts 3.3.0) for build tooling
- TypeScript 4.9.5 for type safety
- Custom NODE_OPTIONS flag (--openssl-legacy-provider) required for compatibility with newer Node.js versions

### Backend Architecture

**Technology Stack:**
- Node.js with Bun runtime support
- Express.js for HTTP server
- WebSocket (ws library) for real-time client communication
- Ethers.js v6 for Ethereum blockchain interaction

**Server Design:**
The backend acts as a proxy between Ethereum nodes and frontend clients:
- Maintains persistent WebSocket connection to Ethereum via Infura
- Subscribes to block events using ethers.js WebSocketProvider
- Broadcasts blockchain data to connected frontend clients
- Caches latest block and transaction data in memory
- Provides REST endpoints for initial data snapshot

**Concurrency Model:**
- Single-threaded Node.js event loop
- Asynchronous I/O for all network operations
- Uses concurrent execution via npm's concurrently package to run frontend and backend simultaneously

**Error Handling:**
- Validates Infura API key configuration at startup
- Handles WebSocket disconnections and reconnection logic
- Rate limiting awareness for Infura free tier

### Data Flow Architecture

**Real-time Data Pipeline:**
1. Infura WebSocket → Ethers.js Provider → Backend Server
2. Backend Server processes and filters blockchain events
3. Backend broadcasts to frontend via WebSocket
4. Frontend updates React state and re-renders visualization

**Data Transformation:**
- Backend fetches full block data including transactions
- Limits transaction display to top 20 per block for performance
- Calculates network metrics (gas price, block number, tx count)
- Frontend adapts data into Vizceral graph format for visualization

**Polling Strategy:**
- Primary updates via WebSocket push events (block events)
- Fallback polling at 10-second intervals (DATA_POLL_DELAY_MS)
- Initial data fetch on component mount

### URL Routing Strategy

**Dynamic Backend URL Resolution:**
The application intelligently constructs backend URLs based on the deployment environment:
- **Local Development:** Uses `http://localhost:4000` and `ws://localhost:4000`
- **Replit Environment:** Detects Replit domains and uses port-specific subdomain format (`https://4000--hostname`)
- **Environment Override:** Respects `REACT_APP_BACKEND_URL` and `REACT_APP_BACKEND_WS_URL` if set

This approach eliminates hardcoded URLs and enables seamless deployment across environments.

### Authentication & Security

**API Key Management:**
- Infura API key stored in environment variables (`.env` file)
- No user authentication system (public dashboard)
- CORS enabled for cross-origin requests
- No sensitive data stored or transmitted beyond blockchain data

**Security Considerations:**
- Frontend-only application with no database or user data
- Blockchain data is public and read-only
- Infura handles Ethereum node security and rate limiting

## External Dependencies

### Third-Party Services

**Infura (Critical Dependency):**
- **Purpose:** Ethereum node infrastructure provider
- **Usage:** WebSocket and HTTP JSON-RPC endpoints for Ethereum mainnet access
- **Configuration:** Requires free-tier API key (Project ID)
- **Endpoints:** 
  - WebSocket: `wss://mainnet.infura.io/ws/v3/{PROJECT_ID}`
  - HTTP: `https://mainnet.infura.io/v3/{PROJECT_ID}`
- **Rate Limits:** Free tier has request limits; may cause occasional "internal error" responses
- **Alternative:** Could be replaced with Alchemy, QuickNode, or self-hosted Ethereum node

### Major Libraries

**Blockchain Interaction:**
- `ethers.js` v6.9.0 - Ethereum library for WebSocket provider and blockchain data parsing

**Visualization:**
- `vizceral` v4.9.0 - Netflix's network traffic visualization library
- `@vx/*` packages - D3.js wrapper components for React
- `d3-array`, `d3-time-format` - D3.js utilities

**UI Framework:**
- `react` v16.12.0 and `react-dom` - Core React library
- `styled-components` v4.4.1 - CSS-in-JS styling
- `rebass` v4.0.7 - Styled system UI components
- `react-spring` v8.0.27 - Animation library

**Server:**
- `express` v4.18.2 - HTTP server framework
- `ws` v8.14.2 - WebSocket server implementation
- `cors` v2.8.5 - Cross-origin resource sharing middleware
- `dotenv` v16.0.3 - Environment variable management

**Development Tools:**
- `concurrently` v8.2.2 - Run multiple npm commands simultaneously
- `@0x/tslint-config` - Code linting configuration
- TypeScript v4.9.5 - Type checking and compilation

### Database

**No Database Used:**
The application is stateless and does not persist any data. All blockchain data is streamed in real-time from Infura and stored only in memory for the current session.

### Deployment Infrastructure

**Original Deployment (Legacy):**
- AWS via `@static/discharge` package
- S3 bucket for static hosting
- CloudFront CDN
- Domain: mesh-viz.0x.org (legacy 0x project)

**Current Deployment:**
- Configured for Replit deployment
- Uses Replit's port-specific subdomain routing
- Environment variables managed through Replit Secrets
- No build artifacts committed to repository