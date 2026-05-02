# Supply Chain Management DApp

**Muhammad Haseeb Zahid | Roll No: 22L-6800**  
Blockchain & DApp Development Assignment — Polygon Mumbai Testnet

---

## Prerequisites

Make sure you have these installed before starting:

- [Node.js](https://nodejs.org/) v18 or higher
- [MetaMask](https://metamask.io/) browser extension
- A wallet with Mumbai testnet MATIC — get free tokens from [https://faucet.polygon.technology](https://faucet.polygon.technology)
- An Alchemy or Infura account for the Mumbai RPC URL

---

## Step 1 — Clone & Install Root Dependencies

```bash
git clone https://github.com/HaseebZahid583/Blockchain.git
cd Blockchain
npm install
```

This installs Hardhat, hardhat-toolbox, and dotenv.

---

## Step 2 — Configure Environment Variables

Copy the example file and fill in your credentials:

```bash
cp .env.example .env
```

Open `.env` and set:

```
POLYGON_MUMBAI_RPC_URL=https://polygon-mumbai.g.alchemy.com/v2/YOUR_ALCHEMY_API_KEY
PRIVATE_KEY=your_wallet_private_key_without_0x_prefix
POLYGONSCAN_API_KEY=your_polygonscan_api_key
```

- Get a free RPC URL at [alchemy.com](https://www.alchemy.com)
- Get a PolygonScan API key at [polygonscan.com/myapikey](https://polygonscan.com/myapikey)
- **Never commit `.env` — it is already in `.gitignore`**

---

## Step 3 — Compile the Smart Contract

```bash
npm run compile
```

Expected output:
```
Compiled 1 Solidity file successfully
```

Artifacts are generated in `artifacts/` (not committed to git).

---

## Step 4 — Run Tests

```bash
npm test
```

All tests must pass before deploying. The test suite covers:

- Deployment and admin assignment
- Role management (assign / revoke)
- Product registration (Manufacturer only)
- Full transfer flow: Manufacturer → Distributor → Retailer → Customer
- Audit trail with 4 history records

---

## Step 5 — Deploy to Polygon Mumbai

```bash
npm run deploy
```

The script will print the contract address and transaction hash, then automatically:

- Save deployment info to `deployment.json`
- Copy the ABI to `frontend/src/contractABI.json`
- Write the contract address to `frontend/src/contractConfig.js`

Note down your contract address and transaction hash for the report.

---

## Step 6 — Verify on PolygonScan (Optional)

```bash
npx hardhat verify --network mumbai <CONTRACT_ADDRESS>
```

After verification, the contract source code will be publicly visible at:  
`https://mumbai.polygonscan.com/address/<CONTRACT_ADDRESS>`

---

## Step 7 — Run the Frontend

```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## Step 8 — Using the DApp

1. Open MetaMask and switch to **Polygon Mumbai** network (Chain ID: 80001)
2. Click **Connect MetaMask** in the DApp
3. The UI shows tabs based on your wallet's role:

| Tab | Who sees it | What it does |
|---|---|---|
| Register | Manufacturer | Register a new product with name + description |
| Transfer | Manufacturer / Distributor / Retailer | Transfer product to the next role in the chain |
| Query | Everyone | Search any product by ID, view full audit trail |
| Admin | Admin wallet only | Assign roles to any wallet address |

4. To set up a full flow, use the **Admin** tab to assign roles to different wallet addresses, then switch MetaMask accounts to simulate each participant.

---

## Project Structure

```
Blockchain/
├── contracts/
│   └── MuhammadHaseebZahid_supplychain.sol   # Smart contract
├── scripts/
│   └── deploy.js                              # Deployment script
├── test/
│   └── supplychain.test.js                    # Unit tests
├── frontend/
│   ├── src/
│   │   ├── App.jsx                            # Main React UI
│   │   ├── contractABI.json                   # Auto-generated after deploy
│   │   └── contractConfig.js                  # Auto-generated after deploy
│   └── package.json
├── hardhat.config.js
├── package.json
├── .env.example                               # Environment template
└── report.txt                                 # Assignment report
```

---

## Available Scripts

From the **project root**:

| Command | Description |
|---|---|
| `npm run compile` | Compile the Solidity contract |
| `npm test` | Run all unit tests on local Hardhat node |
| `npm run deploy` | Deploy to Polygon Mumbai testnet |
| `npm run deploy:local` | Deploy to local Hardhat node |
| `npm run node` | Start a local Hardhat node |

From the **`frontend/`** folder:

| Command | Description |
|---|---|
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Build for production |
| `npm run preview` | Preview the production build |
