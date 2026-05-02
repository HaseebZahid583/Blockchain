// Supply Chain Management DApp
// Muhammad Haseeb Zahid | Roll: 22L-6800
// Blockchain & DApp Development Assignment

import { useState, useEffect, useCallback } from 'react'
import { ethers } from 'ethers'
import contractABI from './contractABI.json'
import { CONTRACT_ADDRESS, NETWORK_CHAIN_ID } from './contractConfig.js'
import './App.css'

// ── Enum mappings (mirror Solidity) ─────────────────────────────────────────
const ROLE_NAMES  = { 0: 'None', 1: 'Manufacturer', 2: 'Distributor', 3: 'Retailer', 4: 'Customer' }
const STATUS_NAMES = { 0: 'Manufactured', 1: 'In Transit', 2: 'At Retailer', 3: 'Delivered' }
const STATUS_COLORS = { 0: '#10b981', 1: '#f59e0b', 2: '#3b82f6', 3: '#7c3aed' }

function App() {
  // ── Wallet & contract state ──────────────────────────────────────────────
  const [provider, setProvider]   = useState(null)
  const [signer, setSigner]       = useState(null)
  const [contract, setContract]   = useState(null)
  const [account, setAccount]     = useState('')
  const [myRole, setMyRole]       = useState(0)
  const [admin, setAdmin]         = useState('')
  const [tab, setTab]             = useState('register')
  const [status, setStatus]       = useState({ msg: '', type: '' })
  const [loading, setLoading]     = useState(false)

  // ── Form states ──────────────────────────────────────────────────────────
  const [prodName, setProdName]   = useState('')
  const [prodDesc, setProdDesc]   = useState('')

  const [txProdId, setTxProdId]   = useState('')
  const [txTarget, setTxTarget]   = useState('')

  const [qProdId, setQProdId]     = useState('')
  const [product, setProduct]     = useState(null)
  const [history, setHistory]     = useState([])

  const [roleAddr, setRoleAddr]   = useState('')
  const [roleVal, setRoleVal]     = useState('1')

  // ── Helpers ──────────────────────────────────────────────────────────────
  const notify = (msg, type = 'info') => setStatus({ msg, type })
  const short   = addr => addr ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : ''

  const withTx = async (fn, successMsg) => {
    setLoading(true)
    setStatus({ msg: '', type: '' })
    try {
      const tx = await fn()
      notify('Transaction submitted, waiting for confirmation…', 'info')
      await tx.wait()
      notify(successMsg, 'success')
    } catch (err) {
      notify(err.reason || err.message || 'Transaction failed', 'error')
    } finally {
      setLoading(false)
    }
  }

  // ── Connect wallet ───────────────────────────────────────────────────────
  const connectWallet = async () => {
    if (!window.ethereum) { notify('MetaMask not detected. Please install it.', 'error'); return }
    try {
      setLoading(true)
      const _provider = new ethers.BrowserProvider(window.ethereum)
      await _provider.send('eth_requestAccounts', [])
      const network = await _provider.getNetwork()
      if (Number(network.chainId) !== NETWORK_CHAIN_ID) {
        notify(`Wrong network. Please switch MetaMask to Polygon Mumbai (chainId ${NETWORK_CHAIN_ID}).`, 'error')
        setLoading(false); return
      }
      const _signer   = await _provider.getSigner()
      const _account  = await _signer.getAddress()
      const _contract = new ethers.Contract(CONTRACT_ADDRESS, contractABI, _signer)
      const [_role, _admin] = await Promise.all([
        _contract.getRole(_account),
        _contract.admin(),
      ])
      setProvider(_provider); setSigner(_signer); setContract(_contract)
      setAccount(_account); setMyRole(Number(_role)); setAdmin(_admin)
      notify(`Connected as ${ROLE_NAMES[Number(_role)] || 'Unknown'} (${short(_account)})`, 'success')
    } catch (err) {
      notify(err.message || 'Could not connect wallet', 'error')
    } finally { setLoading(false) }
  }

  // Auto-refresh role when account changes
  useEffect(() => {
    if (!contract || !account) return
    contract.getRole(account).then(r => setMyRole(Number(r))).catch(() => {})
  }, [contract, account])

  // ── Register product ─────────────────────────────────────────────────────
  const registerProduct = () => withTx(
    () => contract.registerProduct(prodName, prodDesc),
    `Product "${prodName}" registered successfully!`
  ).then(() => { setProdName(''); setProdDesc('') })

  // ── Transfer product ─────────────────────────────────────────────────────
  const transferProduct = async () => {
    const id = parseInt(txProdId)
    if (!id || !txTarget) { notify('Enter a valid product ID and target address.', 'error'); return }
    if (myRole === 1) await withTx(() => contract.transferToDistributor(id, txTarget), 'Transferred to Distributor!')
    else if (myRole === 2) await withTx(() => contract.transferToRetailer(id, txTarget), 'Transferred to Retailer!')
    else if (myRole === 3) await withTx(() => contract.transferToCustomer(id, txTarget), 'Delivered to Customer!')
    else notify('Your role cannot perform a transfer.', 'error')
  }

  // ── Query product ────────────────────────────────────────────────────────
  const queryProduct = async () => {
    const id = parseInt(qProdId)
    if (!id) { notify('Enter a valid product ID.', 'error'); return }
    setLoading(true); setProduct(null); setHistory([])
    try {
      const [p, h] = await Promise.all([
        contract.getProduct(id),
        contract.getProductHistory(id),
      ])
      setProduct({
        id:    Number(p.id),
        name:  p.name,
        desc:  p.description,
        owner: p.currentOwner,
        status: Number(p.status),
        time:  Number(p.timestamp),
      })
      setHistory(h.map(r => ({
        owner:  r.owner,
        status: Number(r.status),
        time:   Number(r.timestamp),
        note:   r.note,
      })))
    } catch (err) {
      notify(err.reason || 'Product not found', 'error')
    } finally { setLoading(false) }
  }

  // ── Assign role ──────────────────────────────────────────────────────────
  const assignRole = () => {
    if (!roleAddr) { notify('Enter an address.', 'error'); return }
    withTx(() => contract.assignRole(roleAddr, parseInt(roleVal)), `Role assigned successfully!`)
      .then(() => { setRoleAddr('') })
  }

  // ── Derived ──────────────────────────────────────────────────────────────
  const isConnected = !!account
  const isAdmin     = account.toLowerCase() === admin.toLowerCase()

  const tabs = [
    { id: 'register', label: '📦 Register',  show: isConnected && myRole === 1 },
    { id: 'transfer', label: '🔄 Transfer',  show: isConnected && myRole >= 1 && myRole <= 3 },
    { id: 'query',    label: '🔍 Query',     show: isConnected },
    { id: 'admin',    label: '⚙️ Admin',     show: isConnected && isAdmin },
  ].filter(t => t.show)

  return (
    <div className="app">
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <header className="header">
        <div className="header-inner">
          <div className="header-brand">
            <span className="header-icon">⛓️</span>
            <div>
              <h1 className="header-title">Supply Chain DApp</h1>
              <p className="header-subtitle">Polygon Mumbai Testnet</p>
            </div>
          </div>
          <div className="header-student">
            <span className="student-name">Muhammad Haseeb Zahid</span>
            <span className="student-roll">Roll No: 22L-6800</span>
          </div>
        </div>
      </header>

      <main className="main">
        {/* ── Status banner ────────────────────────────────────────────── */}
        {status.msg && (
          <div className={`banner banner-${status.type}`}>
            {status.type === 'success' && '✅ '}
            {status.type === 'error'   && '❌ '}
            {status.type === 'info'    && 'ℹ️ '}
            {status.msg}
          </div>
        )}

        {/* ── Connect card ─────────────────────────────────────────────── */}
        {!isConnected ? (
          <div className="card center-card">
            <div className="connect-icon">🦊</div>
            <h2>Connect Your Wallet</h2>
            <p className="muted">Connect MetaMask to interact with the Supply Chain smart contract on Polygon Mumbai.</p>
            <button className="btn btn-primary" onClick={connectWallet} disabled={loading}>
              {loading ? 'Connecting…' : 'Connect MetaMask'}
            </button>
            <div className="contract-info">
              <span className="label">Contract:</span>
              <code>{CONTRACT_ADDRESS}</code>
            </div>
          </div>
        ) : (
          <>
            {/* ── Wallet info bar ──────────────────────────────────────── */}
            <div className="wallet-bar">
              <div className="wallet-item">
                <span className="label">Address</span>
                <code>{short(account)}</code>
              </div>
              <div className="wallet-item">
                <span className="label">Role</span>
                <span className={`badge role-${myRole}`}>{ROLE_NAMES[myRole]}</span>
              </div>
              {isAdmin && (
                <div className="wallet-item">
                  <span className="badge badge-admin">Admin</span>
                </div>
              )}
              <button className="btn btn-sm btn-outline" onClick={connectWallet}>Refresh</button>
            </div>

            {/* ── Tabs ─────────────────────────────────────────────────── */}
            {tabs.length > 0 && (
              <div className="tabs">
                {tabs.map(t => (
                  <button
                    key={t.id}
                    className={`tab ${tab === t.id ? 'tab-active' : ''}`}
                    onClick={() => { setTab(t.id); setStatus({ msg: '', type: '' }) }}
                  >{t.label}</button>
                ))}
              </div>
            )}

            {/* ═══════ Register Product ════════════════════════════════════ */}
            {tab === 'register' && myRole === 1 && (
              <div className="card">
                <h2>📦 Register New Product</h2>
                <p className="muted">Only Manufacturers can register products.</p>
                <div className="form-group">
                  <label>Product Name</label>
                  <input value={prodName} onChange={e => setProdName(e.target.value)}
                    placeholder="e.g. Industrial Widget" className="input" />
                </div>
                <div className="form-group">
                  <label>Description</label>
                  <textarea value={prodDesc} onChange={e => setProdDesc(e.target.value)}
                    placeholder="Describe the product…" className="input textarea" rows={3} />
                </div>
                <button className="btn btn-primary" onClick={registerProduct}
                  disabled={loading || !prodName || !prodDesc}>
                  {loading ? 'Processing…' : 'Register Product'}
                </button>
              </div>
            )}

            {/* ═══════ Transfer Product ════════════════════════════════════ */}
            {tab === 'transfer' && myRole >= 1 && myRole <= 3 && (
              <div className="card">
                <h2>🔄 Transfer Product</h2>
                <div className="transfer-info">
                  {myRole === 1 && <p className="muted">As <strong>Manufacturer</strong> you can transfer to a <strong>Distributor</strong>.</p>}
                  {myRole === 2 && <p className="muted">As <strong>Distributor</strong> you can transfer to a <strong>Retailer</strong>.</p>}
                  {myRole === 3 && <p className="muted">As <strong>Retailer</strong> you can deliver to a <strong>Customer</strong>.</p>}
                </div>
                <div className="pipeline">
                  {['Manufacturer', 'Distributor', 'Retailer', 'Customer'].map((r, i, arr) => (
                    <span key={r} className="pipeline-item">
                      <span className={`pipeline-role ${i + 1 === myRole ? 'active' : i + 1 < myRole ? 'done' : ''}`}>{r}</span>
                      {i < arr.length - 1 && <span className="pipeline-arrow">→</span>}
                    </span>
                  ))}
                </div>
                <div className="form-group">
                  <label>Product ID</label>
                  <input type="number" min="1" value={txProdId}
                    onChange={e => setTxProdId(e.target.value)}
                    placeholder="e.g. 1" className="input" />
                </div>
                <div className="form-group">
                  <label>
                    {myRole === 1 ? 'Distributor Address' : myRole === 2 ? 'Retailer Address' : 'Customer Address'}
                  </label>
                  <input value={txTarget} onChange={e => setTxTarget(e.target.value)}
                    placeholder="0x…" className="input" />
                </div>
                <button className="btn btn-primary" onClick={transferProduct}
                  disabled={loading || !txProdId || !txTarget}>
                  {loading ? 'Processing…' : 'Transfer Product'}
                </button>
              </div>
            )}

            {/* ═══════ Query Product ═══════════════════════════════════════ */}
            {tab === 'query' && (
              <div className="card">
                <h2>🔍 Query Product</h2>
                <div className="form-row">
                  <input type="number" min="1" value={qProdId}
                    onChange={e => setQProdId(e.target.value)}
                    placeholder="Enter Product ID" className="input" />
                  <button className="btn btn-primary" onClick={queryProduct}
                    disabled={loading || !qProdId}>
                    {loading ? 'Loading…' : 'Search'}
                  </button>
                </div>

                {product && (
                  <>
                    <div className="product-card">
                      <div className="product-header">
                        <h3>#{product.id} — {product.name}</h3>
                        <span className="status-badge" style={{ background: STATUS_COLORS[product.status] }}>
                          {STATUS_NAMES[product.status]}
                        </span>
                      </div>
                      <p className="product-desc">{product.desc}</p>
                      <div className="product-meta">
                        <div><span className="label">Current Owner</span><code>{short(product.owner)}</code></div>
                        <div><span className="label">Last Updated</span>
                          <span>{new Date(product.time * 1000).toLocaleString()}</span>
                        </div>
                      </div>
                    </div>

                    <h3 className="history-title">📋 Audit Trail</h3>
                    <div className="timeline">
                      {history.map((h, i) => (
                        <div key={i} className="timeline-item">
                          <div className="timeline-dot" style={{ background: STATUS_COLORS[h.status] }} />
                          <div className="timeline-content">
                            <div className="timeline-header">
                              <span className="status-badge sm" style={{ background: STATUS_COLORS[h.status] }}>
                                {STATUS_NAMES[h.status]}
                              </span>
                              <span className="timeline-time">{new Date(h.time * 1000).toLocaleString()}</span>
                            </div>
                            <div className="timeline-owner"><span className="label">Owner: </span><code>{short(h.owner)}</code></div>
                            <div className="timeline-note">{h.note}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* ═══════ Admin Panel ═════════════════════════════════════════ */}
            {tab === 'admin' && isAdmin && (
              <div className="card">
                <h2>⚙️ Admin Panel</h2>
                <p className="muted">Assign roles to wallet addresses.</p>
                <div className="form-group">
                  <label>Wallet Address</label>
                  <input value={roleAddr} onChange={e => setRoleAddr(e.target.value)}
                    placeholder="0x…" className="input" />
                </div>
                <div className="form-group">
                  <label>Role</label>
                  <select value={roleVal} onChange={e => setRoleVal(e.target.value)} className="input select">
                    <option value="1">Manufacturer</option>
                    <option value="2">Distributor</option>
                    <option value="3">Retailer</option>
                    <option value="4">Customer</option>
                  </select>
                </div>
                <button className="btn btn-primary" onClick={assignRole}
                  disabled={loading || !roleAddr}>
                  {loading ? 'Processing…' : 'Assign Role'}
                </button>

                <div className="admin-info">
                  <span className="label">Admin Address:</span>
                  <code>{admin}</code>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* ── Footer ──────────────────────────────────────────────────────── */}
      <footer className="footer">
        <span>Supply Chain DApp on Polygon Mumbai</span>
        <span className="footer-sep">|</span>
        <strong>Muhammad Haseeb Zahid</strong>
        <span className="footer-sep">|</span>
        <span>Roll No: 22L-6800</span>
      </footer>
    </div>
  )
}

export default App
