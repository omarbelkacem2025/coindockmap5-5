const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const { ethers } = require('ethers');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// Build Ethereum WebSocket URL with Infura Project ID from environment
const INFURA_PROJECT_ID = process.env.INFURA_PROJECT_ID;
let ETH_WS = process.env.REACT_APP_ETH_WS || `wss://mainnet.infura.io/ws/v3/${INFURA_PROJECT_ID}`;

// Substitute ${INFURA_PROJECT_ID} placeholder if present
if (ETH_WS.includes('${INFURA_PROJECT_ID}') && INFURA_PROJECT_ID) {
  ETH_WS = ETH_WS.replace('${INFURA_PROJECT_ID}', INFURA_PROJECT_ID);
}

// Check if using placeholder API key
if (!INFURA_PROJECT_ID || ETH_WS.includes('YOUR_INFURA_PROJECT_ID') || ETH_WS.includes('${INFURA_PROJECT_ID}')) {
  console.error('\n⚠️  WARNING: Infura API key not configured!');
  console.error('Please provide your INFURA_PROJECT_ID in Replit Secrets');
  console.error('Get a free API key at: https://infura.io\n');
}

let provider;
let latestBlock = null;
let latestTransactions = [];
let networkInfo = {
  blockNumber: 0,
  gasPrice: '0',
  txCount: 0,
};
let mockBlockNumber = 18500000;

// Initialize mock data for demo mode
function initMockData() {
  // Create initial mock block
  updateMockBlock();

  // Update mock block every 12 seconds (simulating Ethereum block time)
  setInterval(() => {
    updateMockBlock();

    // Broadcast to all WebSocket clients
    broadcastToClients({
      type: 'NEW_BLOCK',
      payload: {
        block: latestBlock,
        transactions: latestTransactions,
        networkInfo,
      },
    });
  }, 12000);
}

function updateMockBlock() {
  mockBlockNumber++;
  const timestamp = Math.floor(Date.now() / 1000);

  latestBlock = {
    number: mockBlockNumber,
    hash: '0x' + Math.random().toString(16).slice(2).padEnd(64, '0'),
    timestamp: timestamp,
    transactions: [],
    gasUsed: (Math.random() * 15000000).toFixed(0),
    gasLimit: '30000000',
    miner: '0x' + Math.random().toString(16).slice(2).padEnd(40, '0'),
    difficulty: '0',
    txCount: Math.floor(Math.random() * 200) + 50,
  };

  networkInfo = {
    blockNumber: mockBlockNumber,
    gasPrice: (Math.random() * 50 + 10).toFixed(2),
    txCount: latestBlock.txCount,
  };

  // Generate mock transactions
  const txCount = Math.min(20, latestBlock.txCount);
  latestTransactions = Array.from({ length: txCount }, (_, i) => ({
    hash: '0x' + Math.random().toString(16).slice(2).padEnd(64, '0'),
    from: '0x' + Math.random().toString(16).slice(2).padEnd(40, '0'),
    to: '0x' + Math.random().toString(16).slice(2).padEnd(40, '0'),
    value: (Math.random() * 10).toFixed(4),
    gasPrice: (Math.random() * 50 + 10).toFixed(2),
    gasLimit: '21000',
    nonce: Math.floor(Math.random() * 1000),
    blockNumber: mockBlockNumber,
  }));

  for (let i = 0; i < latestBlock.txCount; i++) {
    latestBlock.transactions.push('0x' + Math.random().toString(16).slice(2).padEnd(64, '0'));
  }
}

// Initialize Ethereum provider
async function initEthereumProvider() {
  // Check if we have a valid API key
  const hasValidApiKey = INFURA_PROJECT_ID &&
    INFURA_PROJECT_ID !== 'YOUR_INFURA_PROJECT_ID' &&
    !ETH_WS.includes('YOUR_INFURA_PROJECT_ID');

  if (!hasValidApiKey) {
    console.log('⚠️  Running in DEMO MODE with mock data');
    console.log('💡 To see live Ethereum data, add your Infura API key to the .env file');
    initMockData();
    return;
  }

  console.log('Connecting to Ethereum...');
  console.log('Using WebSocket:', ETH_WS);

  try {
    provider = new ethers.WebSocketProvider(ETH_WS);
  } catch (error) {
    console.error('Failed to connect to Ethereum:', error.message);
    console.log('⚠️  Falling back to DEMO MODE with mock data');
    initMockData();
    return;
  }

  // Subscribe to new blocks
  provider.on('block', async (blockNumber) => {
    try {
      console.log(`New block: ${blockNumber}`);
      const block = await provider.getBlock(blockNumber, true);

      if (block) {
        latestBlock = {
          number: block.number,
          hash: block.hash,
          timestamp: block.timestamp,
          transactions: block.transactions.slice(0, 20), // Limit to 20 transactions
          gasUsed: block.gasUsed.toString(),
          gasLimit: block.gasLimit.toString(),
          miner: block.miner,
          difficulty: block.difficulty ? block.difficulty.toString() : '0',
          txCount: block.transactions.length,
        };

        // Get gas price
        const feeData = await provider.getFeeData();
        networkInfo = {
          blockNumber: block.number,
          gasPrice: feeData.gasPrice ? ethers.formatUnits(feeData.gasPrice, 'gwei') : '0',
          txCount: block.transactions.length,
        };

        // Process transactions (limit to 20)
        latestTransactions = await Promise.all(
          block.transactions.slice(0, 20).map(async (txHash) => {
            try {
              const tx = await provider.getTransaction(txHash);
              if (tx) {
                return {
                  hash: tx.hash,
                  from: tx.from,
                  to: tx.to || 'Contract Creation',
                  value: ethers.formatEther(tx.value),
                  gasPrice: tx.gasPrice ? ethers.formatUnits(tx.gasPrice, 'gwei') : '0',
                  gasLimit: tx.gasLimit.toString(),
                  nonce: tx.nonce,
                  blockNumber: tx.blockNumber,
                };
              }
              return null;
            } catch (err) {
              console.error('Error fetching transaction:', err.message);
              return null;
            }
          })
        );

        latestTransactions = latestTransactions.filter(tx => tx !== null);

        // Broadcast to all WebSocket clients
        broadcastToClients({
          type: 'NEW_BLOCK',
          payload: {
            block: latestBlock,
            transactions: latestTransactions,
            networkInfo,
          },
        });
      }
    } catch (error) {
      console.error('Error processing block:', error.message);
    }
  });

  // Get initial block
  try {
    const blockNumber = await provider.getBlockNumber();
    const block = await provider.getBlock(blockNumber, true);

    if (block) {
      latestBlock = {
        number: block.number,
        hash: block.hash,
        timestamp: block.timestamp,
        transactions: block.transactions.slice(0, 20),
        gasUsed: block.gasUsed.toString(),
        gasLimit: block.gasLimit.toString(),
        miner: block.miner,
        difficulty: block.difficulty ? block.difficulty.toString() : '0',
        txCount: block.transactions.length,
      };

      const feeData = await provider.getFeeData();
      networkInfo = {
        blockNumber: block.number,
        gasPrice: feeData.gasPrice ? ethers.formatUnits(feeData.gasPrice, 'gwei') : '0',
        txCount: block.transactions.length,
      };
    }
  } catch (error) {
    console.error('Error getting initial block:', error.message);
  }

  console.log('Ethereum provider initialized');
}

// Broadcast to all WebSocket clients
function broadcastToClients(data) {
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(data));
    }
  });
}

// WebSocket connection handler
wss.on('connection', (ws) => {
  console.log('New WebSocket client connected');

  // Send current state to new client
  if (latestBlock) {
    ws.send(JSON.stringify({
      type: 'INITIAL_STATE',
      payload: {
        block: latestBlock,
        transactions: latestTransactions,
        networkInfo,
      },
    }));
  }

  ws.on('close', () => {
    console.log('WebSocket client disconnected');
  });

  ws.on('error', (error) => {
    console.error('WebSocket error:', error.message);
  });
});

// REST API endpoints
app.get('/api/snapshot', async (req, res) => {
  try {
    res.json({
      block: latestBlock,
      transactions: latestTransactions,
      networkInfo,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', connected: provider !== null });
});

// Start server
const PORT = process.env.BACKEND_PORT || process.env.PORT || 4000;

async function startServer() {
  try {
    await initEthereumProvider();
  } catch (error) {
    console.error('Error initializing Ethereum provider:', error.message);
    console.log('⚠️  Continuing with DEMO MODE');
    initMockData();
  }

  server.listen(PORT, () => {
    console.log(`\n✅ Server running on port ${PORT}`);
    console.log(`🔌 WebSocket server ready at ws://localhost:${PORT}`);
    console.log(`📊 API endpoint: http://localhost:${PORT}/api/snapshot\n`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
