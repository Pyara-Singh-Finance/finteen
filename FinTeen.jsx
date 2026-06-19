import React, { useState } from 'react';

const VERDICT_STYLES = {
  buy: { label: 'Buy it', color: '#5B8C5A', bg: '#EAF3E9', icon: '✓' },
  wait: { label: 'Wait a bit', color: '#C68A2E', bg: '#FAF1E1', icon: '⏳' },
  skip: { label: 'Skip it', color: '#D85A30', bg: '#FAEBE5', icon: '✕' },
};

function analyzeDecision(text) {
  const lower = text.toLowerCase();
  const amountMatch = text.match(/(?:rs\.?|₹|inr)\s?(\d+)|(\d+)\s?(?:rs\.?|rupees|₹)/i);
  const amount = amountMatch ? parseInt(amountMatch[1] || amountMatch[2]) : null;
  const allowanceMatch = text.match(/(\d+)\s?(?:per month|\/month|monthly|allowance|pocket money)/i);
  const allowance = allowanceMatch ? parseInt(allowanceMatch[1]) : null;
  const savedMatch = text.match(/(?:saved|have)\s?(?:rs\.?|₹)?\s?(\d+)/i);
  const saved = savedMatch ? parseInt(savedMatch[1]) : null;

  const hasRecurring = /subscription|monthly|recurring|every month/i.test(lower);
  const hasUrgent = /need|emergency|required|necessary/i.test(lower);
  const hasWant = /want|wanna|wish|like to/i.test(lower);

  let verdict = 'wait';
  let reasons = [];

  if (amount && allowance) {
    const ratio = amount / allowance;
    if (ratio < 0.15) {
      verdict = 'buy';
      reasons.push(`₹${amount} is a small slice of your ₹${allowance} — won't dent much.`);
    } else if (ratio < 0.4) {
      verdict = saved && saved >= amount ? 'buy' : 'wait';
      reasons.push(`₹${amount} is a decent chunk of ₹${allowance}, so it's worth a beat before clicking buy.`);
    } else {
      verdict = 'skip';
      reasons.push(`₹${amount} eats a big part of your ₹${allowance} — that's a lot for one thing.`);
    }
  } else if (amount) {
    verdict = amount <= 300 ? 'buy' : 'wait';
    reasons.push(`Didn't catch your income, so going on the price alone — ₹${amount} is ${amount <= 300 ? 'pretty low-stakes' : 'worth thinking through'}.`);
  } else {
    reasons.push("Couldn't pin down a number, so here's a general read.");
  }

  if (hasRecurring) {
    if (verdict === 'buy') verdict = 'wait';
    reasons.push("It's recurring, not one-time — that adds up differently than a single purchase.");
  }
  if (hasUrgent && verdict !== 'buy') {
    verdict = 'buy';
    reasons.push("Sounds like this one's actually necessary, not just a want.");
  }
  if (hasWant && !hasUrgent && verdict === 'wait') {
    reasons.push("This is a 'want', which is fine — just means it's optional, not urgent.");
  }
  if (saved !== null && amount !== null) {
    if (saved >= amount) reasons.push(`You've already got ₹${saved} saved, which covers it.`);
    else reasons.push(`You're ₹${amount - saved} short of having this saved up already.`);
  }

  return { verdict, reasons, amount, allowance, saved };
}

export default function FinTeen() {
  const [screen, setScreen] = useState('home');
  const [input, setInput] = useState('');
  const [history, setHistory] = useState([]);
  const [current, setCurrent] = useState(null);
  const [clarify, setClarify] = useState('');
  const [needsClarify, setNeedsClarify] = useState(false);

  const handleSubmit = () => {
    if (!input.trim()) return;
    const result = analyzeDecision(input);
    if (!result.amount && !needsClarify) {
      setNeedsClarify(true);
      setCurrent({ text: input, result });
      return;
    }
    finalize(input, result);
  };

  const handleClarifySubmit = () => {
    const combined = input + ' ' + clarify;
    const result = analyzeDecision(combined);
    finalize(combined, result);
  };

  const finalize = (text, result) => {
    const entry = {
      text,
      result,
      time: new Date().toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    setHistory([entry, ...history]);
    setCurrent(entry);
    setScreen('result');
    setNeedsClarify(false);
    setClarify('');
  };

  const reset = () => {
    setInput('');
    setCurrent(null);
    setNeedsClarify(false);
    setClarify('');
    setScreen('home');
  };

  const styles = {
    page: {
      fontFamily: "'Public Sans', 'Inter', sans-serif",
      background: '#FAF6ED',
      minHeight: '600px',
      color: '#1F2B3D',
      maxWidth: '480px',
      margin: '0 auto',
      borderRadius: '20px',
      overflow: 'hidden',
      border: '1px solid #E5DCC8',
      display: 'flex',
      flexDirection: 'column',
    },
    header: {
      padding: '20px 24px 16px',
      borderBottom: '1px solid #E5DCC8',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    logo: {
      fontFamily: "'Space Grotesk', sans-serif",
      fontWeight: 700,
      fontSize: '20px',
      letterSpacing: '-0.3px',
    },
    navBtn: {
      fontSize: '13px',
      color: '#6B6354',
      background: 'none',
      border: 'none',
      cursor: 'pointer',
      padding: '6px 10px',
      borderRadius: '8px',
    },
    body: {
      padding: '28px 24px',
      flex: 1,
    },
  };

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div style={styles.logo}>FinTeen</div>
        <button
          style={styles.navBtn}
          onClick={() => setScreen(screen === 'history' ? 'home' : 'history')}
        >
          {screen === 'history' ? '← Back' : `History (${history.length})`}
        </button>
      </div>

      <div style={styles.body}>
        {screen === 'home' && !needsClarify && (
          <div>
            <p
              style={{
                fontFamily: "'Space Grotesk', sans-serif",
                fontSize: '22px',
                fontWeight: 600,
                lineHeight: 1.3,
                margin: '0 0 8px',
              }}
            >
              What are you thinking of buying?
            </p>
            <p style={{ fontSize: '14px', color: '#6B6354', margin: '0 0 20px' }}>
              Just type it out like you'd tell a friend. Include the price and your allowance if you can.
            </p>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="e.g. I want to buy a ₹200 Steam game, I get ₹1000 a month allowance and have ₹150 saved"
              style={{
                width: '100%',
                minHeight: '110px',
                padding: '14px',
                borderRadius: '12px',
                border: '1.5px solid #E5DCC8',
                fontFamily: 'inherit',
                fontSize: '15px',
                resize: 'vertical',
                outline: 'none',
                background: '#fff',
                boxSizing: 'border-box',
              }}
            />
            <button
              onClick={handleSubmit}
              disabled={!input.trim()}
              style={{
                marginTop: '14px',
                width: '100%',
                padding: '13px',
                borderRadius: '12px',
                border: 'none',
                background: input.trim() ? '#1F2B3D' : '#D9D3C2',
                color: '#fff',
                fontSize: '15px',
                fontWeight: 600,
                cursor: input.trim() ? 'pointer' : 'default',
                fontFamily: "'Space Grotesk', sans-serif",
              }}
            >
              Get a read on it
            </button>
          </div>
        )}

        {needsClarify && screen === 'home' && (
          <div>
            <p
              style={{
                fontFamily: "'Space Grotesk', sans-serif",
                fontSize: '18px',
                fontWeight: 600,
                margin: '0 0 8px',
              }}
            >
              Quick one before I answer —
            </p>
            <p style={{ fontSize: '14px', color: '#6B6354', margin: '0 0 16px' }}>
              How much do you usually get, and how often? (e.g. "₹1000 a month")
            </p>
            <input
              value={clarify}
              onChange={(e) => setClarify(e.target.value)}
              placeholder="₹1000 per month"
              style={{
                width: '100%',
                padding: '12px 14px',
                borderRadius: '12px',
                border: '1.5px solid #E5DCC8',
                fontSize: '15px',
                outline: 'none',
                boxSizing: 'border-box',
                fontFamily: 'inherit',
              }}
            />
            <button
              onClick={handleClarifySubmit}
              disabled={!clarify.trim()}
              style={{
                marginTop: '14px',
                width: '100%',
                padding: '13px',
                borderRadius: '12px',
                border: 'none',
                background: clarify.trim() ? '#1F2B3D' : '#D9D3C2',
                color: '#fff',
                fontSize: '15px',
                fontWeight: 600,
                cursor: clarify.trim() ? 'pointer' : 'default',
                fontFamily: "'Space Grotesk', sans-serif",
              }}
            >
              Now tell me
            </button>
          </div>
        )}

        {screen === 'result' && current && (
          <div>
            <div
              style={{
                background: VERDICT_STYLES[current.result.verdict].bg,
                borderRadius: '16px',
                padding: '24px',
                textAlign: 'center',
                marginBottom: '20px',
                transform: 'scale(1)',
                animation: 'stampIn 0.35s ease-out',
              }}
            >
              <div style={{ fontSize: '32px', marginBottom: '6px' }}>
                {VERDICT_STYLES[current.result.verdict].icon}
              </div>
              <div
                style={{
                  fontFamily: "'Space Grotesk', sans-serif",
                  fontSize: '26px',
                  fontWeight: 700,
                  color: VERDICT_STYLES[current.result.verdict].color,
                  letterSpacing: '-0.5px',
                }}
              >
                {VERDICT_STYLES[current.result.verdict].label.toUpperCase()}
              </div>
            </div>

            <p style={{ fontSize: '13px', color: '#6B6354', fontStyle: 'italic', margin: '0 0 14px', lineHeight: 1.5 }}>
              "{current.text}"
            </p>

            <div style={{ background: '#fff', border: '1px solid #E5DCC8', borderRadius: '12px', padding: '16px' }}>
              {current.result.reasons.map((r, i) => (
                <p key={i} style={{ fontSize: '14px', margin: i === 0 ? '0 0 8px' : '8px 0', lineHeight: 1.5 }}>
                  {r}
                </p>
              ))}
            </div>

            <button
              onClick={reset}
              style={{
                marginTop: '18px',
                width: '100%',
                padding: '13px',
                borderRadius: '12px',
                border: '1.5px solid #1F2B3D',
                background: 'transparent',
                color: '#1F2B3D',
                fontSize: '15px',
                fontWeight: 600,
                cursor: 'pointer',
                fontFamily: "'Space Grotesk', sans-serif",
              }}
            >
              Ask about something else
            </button>
          </div>
        )}

        {screen === 'history' && (
          <div>
            <p style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: '18px', fontWeight: 600, margin: '0 0 16px' }}>
              Your past decisions
            </p>
            {history.length === 0 ? (
              <p style={{ fontSize: '14px', color: '#6B6354' }}>
                Nothing yet — ask about a purchase to get started.
              </p>
            ) : (
              history.map((h, i) => (
                <div
                  key={i}
                  style={{
                    background: '#fff',
                    border: '1px solid #E5DCC8',
                    borderRadius: '12px',
                    padding: '14px',
                    marginBottom: '10px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <span
                      style={{
                        fontSize: '12px',
                        fontWeight: 700,
                        color: VERDICT_STYLES[h.result.verdict].color,
                        textTransform: 'uppercase',
                        letterSpacing: '0.3px',
                      }}
                    >
                      {VERDICT_STYLES[h.result.verdict].label}
                    </span>
                    <span style={{ fontSize: '11px', color: '#A39B87' }}>{h.time}</span>
                  </div>
                  <p style={{ fontSize: '13px', color: '#4A4438', margin: 0, lineHeight: 1.4 }}>{h.text}</p>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      <style>{`
        @keyframes stampIn {
          0% { transform: scale(0.85) rotate(-2deg); opacity: 0; }
          100% { transform: scale(1) rotate(0deg); opacity: 1; }
        }
        textarea:focus, input:focus {
          border-color: #1F2B3D !important;
        }
      `}</style>
    </div>
  );
}
