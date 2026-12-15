// Generated from contracts/artifacts (SealedCups)
export const CUPS = "0x7c0B5252b6907494e9921fc3553E6E6ae058f495" as const;
export const DEPLOY_BLOCK = 12341783n;
export const abi = [
 {
  "inputs": [],
  "name": "BadBid",
  "type": "error"
 },
 {
  "inputs": [],
  "name": "InvalidKMSSignatures",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "enum SealedCups.Phase",
    "name": "have",
    "type": "uint8"
   }
  ],
  "name": "WrongPhase",
  "type": "error"
 },
 {
  "inputs": [],
  "name": "ZamaProtocolUnsupported",
  "type": "error"
 },
 {
  "anonymous": false,
  "inputs": [
   {
    "indexed": true,
    "internalType": "address",
    "name": "player",
    "type": "address"
   },
   {
    "indexed": true,
    "internalType": "uint32",
    "name": "id",
    "type": "uint32"
   },
   {
    "indexed": false,
    "internalType": "uint8",
    "name": "q",
    "type": "uint8"
   },
   {
    "indexed": false,
    "internalType": "uint8",
    "name": "f",
    "type": "uint8"
   }
  ],
  "name": "BidMade",
  "type": "event"
 },
 {
  "anonymous": false,
  "inputs": [
   {
    "indexed": false,
    "internalType": "bytes32[]",
    "name": "handlesList",
    "type": "bytes32[]"
   },
   {
    "indexed": false,
    "internalType": "bytes",
    "name": "abiEncodedCleartexts",
    "type": "bytes"
   }
  ],
  "name": "PublicDecryptionVerified",
  "type": "event"
 },
 {
  "anonymous": false,
  "inputs": [
   {
    "indexed": true,
    "internalType": "address",
    "name": "player",
    "type": "address"
   },
   {
    "indexed": true,
    "internalType": "uint32",
    "name": "id",
    "type": "uint32"
   }
  ],
  "name": "Rolled",
  "type": "event"
 },
 {
  "anonymous": false,
  "inputs": [
   {
    "indexed": true,
    "internalType": "address",
    "name": "player",
    "type": "address"
   },
   {
    "indexed": true,
    "internalType": "uint32",
    "name": "id",
    "type": "uint32"
   },
   {
    "indexed": false,
    "internalType": "bool",
    "name": "won",
    "type": "bool"
   },
   {
    "indexed": false,
    "internalType": "bool",
    "name": "hobbCalled",
    "type": "bool"
   },
   {
    "indexed": false,
    "internalType": "uint8",
    "name": "total",
    "type": "uint8"
   },
   {
    "indexed": false,
    "internalType": "uint8",
    "name": "q",
    "type": "uint8"
   },
   {
    "indexed": false,
    "internalType": "uint8",
    "name": "f",
    "type": "uint8"
   },
   {
    "indexed": false,
    "internalType": "uint8[5]",
    "name": "mine",
    "type": "uint8[5]"
   },
   {
    "indexed": false,
    "internalType": "uint8[5]",
    "name": "hobb",
    "type": "uint8[5]"
   }
  ],
  "name": "Settled",
  "type": "event"
 },
 {
  "inputs": [],
  "name": "DICE",
  "outputs": [
   {
    "internalType": "uint8",
    "name": "",
    "type": "uint8"
   }
  ],
  "stateMutability": "view",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "uint8",
    "name": "q",
    "type": "uint8"
   },
   {
    "internalType": "uint8",
    "name": "f",
    "type": "uint8"
   }
  ],
  "name": "bid",
  "outputs": [],
  "stateMutability": "nonpayable",
  "type": "function"
 },
 {
  "inputs": [],
  "name": "confidentialProtocolId",
  "outputs": [
   {
    "internalType": "uint256",
    "name": "",
    "type": "uint256"
   }
  ],
  "stateMutability": "view",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "player",
    "type": "address"
   }
  ],
  "name": "hobbDice",
  "outputs": [
   {
    "internalType": "bytes32[5]",
    "name": "h",
    "type": "bytes32[5]"
   }
  ],
  "stateMutability": "view",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "player",
    "type": "address"
   }
  ],
  "name": "myDice",
  "outputs": [
   {
    "internalType": "bytes32[5]",
    "name": "h",
    "type": "bytes32[5]"
   }
  ],
  "stateMutability": "view",
  "type": "function"
 },
 {
  "inputs": [],
  "name": "playerCount",
  "outputs": [
   {
    "internalType": "uint256",
    "name": "",
    "type": "uint256"
   }
  ],
  "stateMutability": "view",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "",
    "type": "uint256"
   }
  ],
  "name": "players",
  "outputs": [
   {
    "internalType": "address",
    "name": "",
    "type": "address"
   }
  ],
  "stateMutability": "view",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "player",
    "type": "address"
   }
  ],
  "name": "records",
  "outputs": [
   {
    "internalType": "uint32",
    "name": "wins",
    "type": "uint32"
   },
   {
    "internalType": "uint32",
    "name": "losses",
    "type": "uint32"
   },
   {
    "internalType": "uint32",
    "name": "streak",
    "type": "uint32"
   },
   {
    "internalType": "uint32",
    "name": "best",
    "type": "uint32"
   }
  ],
  "stateMutability": "view",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "player",
    "type": "address"
   }
  ],
  "name": "revealHandles",
  "outputs": [
   {
    "internalType": "bytes32[]",
    "name": "h",
    "type": "bytes32[]"
   }
  ],
  "stateMutability": "view",
  "type": "function"
 },
 {
  "inputs": [],
  "name": "roll",
  "outputs": [],
  "stateMutability": "nonpayable",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "player",
    "type": "address"
   }
  ],
  "name": "roundOf",
  "outputs": [
   {
    "internalType": "enum SealedCups.Phase",
    "name": "phase",
    "type": "uint8"
   },
   {
    "internalType": "uint32",
    "name": "id",
    "type": "uint32"
   },
   {
    "internalType": "uint8",
    "name": "q",
    "type": "uint8"
   },
   {
    "internalType": "uint8",
    "name": "f",
    "type": "uint8"
   }
  ],
  "stateMutability": "view",
  "type": "function"
 },
 {
  "inputs": [],
  "name": "roundsPlayed",
  "outputs": [
   {
    "internalType": "uint256",
    "name": "",
    "type": "uint256"
   }
  ],
  "stateMutability": "view",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "player",
    "type": "address"
   },
   {
    "internalType": "bytes",
    "name": "cleartexts",
    "type": "bytes"
   },
   {
    "internalType": "bytes",
    "name": "proof",
    "type": "bytes"
   }
  ],
  "name": "settle",
  "outputs": [],
  "stateMutability": "nonpayable",
  "type": "function"
 }
] as const;
