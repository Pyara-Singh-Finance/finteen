import React, { useEffect, useState } from 'react';

const VERDICT_STYLES = {
  buy: { label: 'Go for it', color: '#5B8C5A', bg: '#EAF3E9', icon: '✅' },
  wait: { label: 'Think it over', color: '#C68A2E', bg: '#FAF1E1', icon: '💭' },
  skip: { label: 'Hold off', color: '#D85A30', bg: '#FAEBE5', icon: '🚫' },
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
    const ratioPct = (ratio * 100).toFixed(0);
    if (ratio < 0.15) {
      verdict = 'buy';
      reasons.push(`This costs only ${ratioPct}% of your monthly allowance, so it is likely affordable right now.`);
      reasons.push(`₹${amount} is a small portion of your ₹${allowance} budget, leaving room for other goals and essentials.`);
    } else if (ratio < 0.4) {
      verdict = saved && saved >= amount ? 'buy' : 'wait';
      reasons.push(`This is ${ratioPct}% of your allowance, which makes it a moderate but not unreasonable expense.`);
      if (saved && saved >= amount) {
        reasons.push(`Because you already have ₹${saved} saved, you can cover it without delaying or borrowing.`);
      } else {
        reasons.push(`If you don't have the full amount saved, it's worth pausing to avoid overspending.`);
      }
    } else {
      verdict = 'skip';
      reasons.push(`This would use ${ratioPct}% of your monthly allowance, which is a heavy share for one purchase.`);
      reasons.push(`At ₹${amount}, it could crowd out other important expenses or savings goals.`);
    }
  } else if (amount) {
    verdict = amount <= 300 ? 'buy' : 'wait';
    reasons.push(`I only saw the price, and ₹${amount} ${amount <= 300 ? 'is usually small enough to treat as a low-risk decision' : 'feels like a purchase worth reconsidering before you buy'}.`);
  } else {
    verdict = 'wait';
    reasons.push("I couldn't identify a price, so I recommend holding off until you know the exact cost.");
  }

  if (hasRecurring) {
    if (verdict === 'buy') verdict = 'wait';
    reasons.push("This is a recurring cost, so it matters more than a one-time purchase because it repeats.");
  }
  if (hasUrgent && verdict !== 'buy') {
    verdict = 'buy';
    reasons.push("This sounds like a necessary purchase, so it may be worth doing sooner rather than later.");
  }
  if (hasWant && !hasUrgent && verdict === 'wait') {
    reasons.push("This seems like a want rather than a need, so taking extra time to decide is smart.");
  }
  if (saved !== null && amount !== null) {
    if (saved >= amount) reasons.unshift(`You already have ₹${saved} saved, so this purchase is covered without added stress.`);
    else reasons.push(`You're still ₹${amount - saved} short of the price, so saving a bit more first would be safer.`);
  }

  return { verdict, reasons, amount, allowance, saved };
}

export default function FinTeen({ username, onLogout }) {
  const [sessions, setSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [input, setInput] = useState('');
  const [clarify, setClarify] = useState('');
  const [pendingMessage, setPendingMessage] = useState('');
  const [needsClarify, setNeedsClarify] = useState(false);
  const [hasLoadedSessions, setHasLoadedSessions] = useState(false);

  const storageKey = username ? `finteen-user-${username}` : null;

  const activeSession = sessions.find((session) => session.id === activeSessionId) || null;

  const formatTime = () =>
    new Date().toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });

  const createTitle = (text) => {
    const trimmed = text.trim();
    if (!trimmed) return 'Untitled chat';
    return trimmed.length > 40 ? `${trimmed.slice(0, 40)}...` : trimmed;
  };

  const createUserMessage = (text) => ({
    id: `user-${Date.now()}`,
    role: 'user',
    text,
    time: formatTime(),
  });

  const createAssistantMessage = (text, result) => ({
    id: `assistant-${Date.now()}`,
    role: 'assistant',
    text,
    verdict: result.verdict,
    reasons: result.reasons,
    amount: result.amount,
    allowance: result.allowance,
    saved: result.saved,
    time: formatTime(),
  });

  useEffect(() => {
    if (!username || !storageKey) {
      setSessions([]);
      setActiveSessionId(null);
      setHasLoadedSessions(true);
      return;
    }

    setHasLoadedSessions(false);
    const stored = localStorage.getItem(storageKey);
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed.sessions)) {
          setSessions(parsed.sessions);
          if (!activeSessionId && parsed.sessions.length > 0) {
            setActiveSessionId(parsed.sessions[0].id);
          }
        }
      } catch (error) {
        console.error(error);
      }
    }
    setHasLoadedSessions(true);
  }, [storageKey, username]);

  useEffect(() => {
    if (!username || !storageKey || !hasLoadedSessions) return;
    try {
      const stored = localStorage.getItem(storageKey);
      const parsed = stored ? JSON.parse(stored) : {};
      const next = { ...parsed, password: parsed.password || '', sessions };
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch (error) {
      console.error(error);
    }
  }, [sessions, storageKey, username, hasLoadedSessions]);

  const finalizeChat = (text, result) => {
    const userMessage = createUserMessage(text);
    const assistantMessage = createAssistantMessage(text, result);

    if (activeSession) {
      const updatedSessions = sessions.map((session) =>
        session.id === activeSession.id
          ? {
              ...session,
              title: session.title || createTitle(text),
              updatedAt: formatTime(),
              messages: [...session.messages, userMessage, assistantMessage],
            }
          : session
      );
      setSessions(updatedSessions);
    } else {
      const newSession = {
        id: `session-${Date.now()}`,
        title: createTitle(text),
        createdAt: formatTime(),
        updatedAt: formatTime(),
        messages: [userMessage, assistantMessage],
      };
      setSessions([newSession, ...sessions]);
      setActiveSessionId(newSession.id);
    }

    setInput('');
    setClarify('');
    setPendingMessage('');
    setNeedsClarify(false);
  };

  const handleSubmit = () => {
    if (!input.trim()) return;

    const result = analyzeDecision(input);
    if (!result.amount && !needsClarify) {
      setNeedsClarify(true);
      setPendingMessage(input);
      setInput('');
      return;
    }

    const finalText = needsClarify ? `${pendingMessage} ${clarify}` : input;
    const finalResult = needsClarify ? analyzeDecision(finalText) : result;
    finalizeChat(finalText, finalResult);
  };

  const handleClarifySubmit = () => {
    if (!clarify.trim()) return;
    const combined = `${pendingMessage} ${clarify}`;
    const result = analyzeDecision(combined);
    finalizeChat(combined, result);
  };

  const startNewChat = () => {
    setActiveSessionId(null);
    setInput('');
    setClarify('');
    setPendingMessage('');
    setNeedsClarify(false);
  };

  const selectSession = (id) => {
    setActiveSessionId(id);
    setClarify('');
    setPendingMessage('');
    setNeedsClarify(false);
  };

  const styles = {
    page: {
      fontFamily: "'Inter', 'Public Sans', sans-serif",
      background: '#040404',
      minHeight: '100vh',
      color: '#F8FAFC',
      padding: '24px',
      boxSizing: 'border-box',
    },
    card: {
      maxWidth: '1040px',
      margin: '0 auto',
      background: '#0B0B0E',
      borderRadius: '24px',
      boxShadow: '0 24px 100px rgba(0, 0, 0, 0.75)',
      overflow: 'hidden',
      display: 'flex',
      flexDirection: 'column',
      minHeight: 'calc(100vh - 48px)',
      border: '1px solid rgba(255,255,255,0.06)',
      animation: 'popIn 0.65s ease forwards',
    },
    header: {
      padding: '24px 28px',
      borderBottom: '1px solid rgba(255,255,255,0.08)',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    logo: {
      display: 'flex',
      flexDirection: 'column',
      gap: '4px',
    },
    title: {
      fontSize: '22px',
      fontWeight: 700,
      letterSpacing: '-0.4px',
      color: '#FFFFFF',
    },
    subtitle: {
      fontSize: '13px',
      color: '#D1D5DB',
    },
    topActions: {
      display: 'flex',
      gap: '10px',
      alignItems: 'center',
      flexWrap: 'wrap',
    },
    button: {
      border: '1px solid rgba(255,255,255,0.12)',
      background: 'rgba(255,255,255,0.04)',
      color: '#F8FAFC',
      borderRadius: '12px',
      padding: '10px 16px',
      cursor: 'pointer',
      fontSize: '14px',
      fontWeight: 600,
      transition: 'background 0.2s, transform 0.2s',
    },
    primaryButton: {
      border: 'none',
      background: '#FFFFFF',
      color: '#111827',
      borderRadius: '12px',
      padding: '10px 16px',
      cursor: 'pointer',
      fontSize: '14px',
      fontWeight: 700,
    },
    body: {
      display: 'flex',
      flex: 1,
      minHeight: '0',
      overflow: 'hidden',
    },
    sidebar: {
      width: '300px',
      borderRight: '1px solid rgba(255,255,255,0.08)',
      padding: '24px 20px',
      overflowY: 'auto',
      background: '#080808',
    },
    sidebarHeader: {
      fontSize: '14px',
      fontWeight: 700,
      marginBottom: '16px',
      color: '#FFFFFF',
    },
    sessionItem: {
      width: '100%',
      padding: '14px 16px',
      borderRadius: '16px',
      background: '#101010',
      border: '1px solid transparent',
      cursor: 'pointer',
      marginBottom: '12px',
      textAlign: 'left',
      transition: 'background 0.2s, border-color 0.2s',
      color: '#E5E7EB',
    },
    sessionItemActive: {
      borderColor: '#FFFFFF',
      background: '#1F1F1F',
    },
    sessionTitle: {
      fontSize: '14px',
      fontWeight: 700,
      marginBottom: '6px',
      color: '#F8FAFC',
      textAlign: 'left',
    },
    sessionTime: {
      fontSize: '12px',
      color: '#9CA3AF',
    },
    chatArea: {
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      padding: '24px 28px',
      overflow: 'hidden',
    },
    messages: {
      flex: 1,
      overflowY: 'auto',
      display: 'flex',
      flexDirection: 'column',
      gap: '20px',
      paddingRight: '10px',
      marginBottom: '16px',
    },
    messageRow: {
      display: 'flex',
      flexDirection: 'column',
      gap: '12px',
    },
    userBubble: {
      alignSelf: 'flex-end',
      maxWidth: '70%',
      background: '#1F2937',
      color: '#F8FAFC',
      borderRadius: '18px 18px 6px 18px',
      padding: '16px',
      boxShadow: '0 12px 24px rgba(0, 0, 0, 0.5)',
      lineHeight: 1.7,
    },
    assistantBubble: {
      alignSelf: 'flex-start',
      maxWidth: '82%',
      background: '#141414',
      color: '#F8FAFC',
      borderRadius: '18px 18px 18px 6px',
      padding: '20px',
      boxShadow: '0 12px 24px rgba(0, 0, 0, 0.45)',
      lineHeight: 1.7,
    },
    verdictCard: {
      borderRadius: '18px',
      padding: '18px',
      marginBottom: '14px',
      border: '1px solid rgba(255,255,255,0.08)',
      background: '#0F172A',
    },
    verdictTop: {
      display: 'flex',
      alignItems: 'center',
      gap: '14px',
      marginBottom: '14px',
    },
    verdictCircle: (color) => ({
      width: '40px',
      height: '40px',
      borderRadius: '50%',
      background: color,
      display: 'grid',
      placeItems: 'center',
      color: '#ffffff',
      fontSize: '18px',
    }),
    verdictLabel: {
      fontSize: '18px',
      fontWeight: 700,
      color: '#F8FAFC',
    },
    verdictSubtext: {
      fontSize: '14px',
      color: '#CBD5E1',
      lineHeight: 1.7,
    },
    reasonsList: {
      marginTop: '12px',
      paddingLeft: '18px',
      color: '#E5E7EB',
      lineHeight: 1.8,
    },
    inputArea: {
      paddingTop: '16px',
      borderTop: '1px solid rgba(255,255,255,0.08)',
    },
    textarea: {
      width: '100%',
      minHeight: '120px',
      padding: '18px',
      borderRadius: '18px',
      border: '1px solid rgba(255,255,255,0.08)',
      resize: 'vertical',
      fontSize: '15px',
      outline: 'none',
      background: '#070707',
      color: '#F8FAFC',
      boxSizing: 'border-box',
    },
    sendRow: {
      display: 'flex',
      gap: '12px',
      marginTop: '16px',
      alignItems: 'center',
      flexWrap: 'wrap',
    },
    clarifyBox: {
      background: '#0F172A',
      border: '1px solid rgba(255,255,255,0.08)',
      borderRadius: '16px',
      padding: '16px',
      marginTop: '18px',
    },
    placeholder: {
      color: '#D1D5DB',
      fontSize: '15px',
      lineHeight: 1.75,
      maxWidth: '560px',
    },
  };

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <div style={styles.header}>
          <div style={styles.logo}>
            <div style={styles.title}>FinTeen</div>
            <div style={styles.subtitle}>A clean, chat-style spending coach with saved decision history.</div>
            <div style={{ fontSize: '13px', color: '#9CA3AF' }}>Signed in as {username}</div>
          </div>
          <div style={styles.topActions}>
            <button style={styles.button} onClick={startNewChat}>
              + New chat
            </button>
            <button
              style={styles.primaryButton}
              onClick={() => document.getElementById('finance-input')?.focus()}
            >
              Ask something
            </button>
            <button style={styles.button} onClick={onLogout}>
              Logout
            </button>
          </div>
        </div>

        <div style={styles.body}>
          <aside style={styles.sidebar}>
            <div style={styles.sidebarHeader}>Recent chats</div>
            {sessions.length === 0 ? (
              <div style={{ color: '#6B7280', fontSize: '14px' }}>
                Start a chat to build your history.
              </div>
            ) : (
              sessions.map((session) => {
                const active = session.id === activeSessionId;
                return (
                  <button
                    key={session.id}
                    style={{
                      ...styles.sessionItem,
                      ...(active ? styles.sessionItemActive : {}),
                    }}
                    onClick={() => selectSession(session.id)}
                  >
                    <div style={styles.sessionTitle}>{session.title}</div>
                    <div style={styles.sessionTime}>{session.updatedAt}</div>
                  </button>
                );
              })
            )}
          </aside>

          <main style={styles.chatArea}>
            {activeSession ? (
              <>
                <div style={{ marginBottom: '18px' }}>
                  <div style={{ fontSize: '16px', fontWeight: 700, marginBottom: '4px' }}>{activeSession.title}</div>
                  <div style={{ fontSize: '13px', color: '#6B7280' }}>
                    Continue the conversation below. Your previous choices are saved in this chat.
                  </div>
                </div>

                <div style={styles.messages}>
                  {activeSession.messages.map((message) =>
                    message.role === 'user' ? (
                      <div key={message.id} style={styles.messageRow}>
                        <div style={styles.userBubble}>
                          <div style={{ fontSize: '15px' }}>{message.text}</div>
                          <div style={{ fontSize: '11px', color: '#9CA3AF', marginTop: '10px' }}>{message.time}</div>
                        </div>
                      </div>
                    ) : (
                      <div key={message.id} style={styles.messageRow}>
                        <div style={styles.assistantBubble}>
                          <div style={styles.verdictCard}>
                            <div style={styles.verdictTop}>
                              <div style={styles.verdictCircle(VERDICT_STYLES[message.verdict].color)}>
                                {VERDICT_STYLES[message.verdict].icon}
                              </div>
                              <div>
                                <div style={styles.verdictLabel}>{VERDICT_STYLES[message.verdict].label}</div>
                                <div style={styles.verdictSubtext}>A clear recommendation with the key reasons right underneath.</div>
                              </div>
                            </div>
                            <div style={styles.reasonsList}>
                              {message.reasons.map((reason, idx) => (
                                <div key={idx} style={{ marginBottom: '10px' }}>
                                  • {reason}
                                </div>
                              ))}
                            </div>
                          </div>
                          <div style={{ fontSize: '11px', color: '#9CA3AF' }}>{message.time}</div>
                        </div>
                      </div>
                    )
                  )}
                </div>
              </>
            ) : (
              <div style={styles.placeholder}>
                <div style={{ fontSize: '20px', fontWeight: 700, marginBottom: '12px' }}>Start your first decision chat</div>
                <div>
                  Enter a purchase idea below and get a conversational recommendation. Use the sidebar to return to past chats and continue the conversation.
                </div>
              </div>
            )}

            <div style={styles.inputArea}>
              <textarea
                id="finance-input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="e.g. I want to buy a ₹1500 chair, my allowance is ₹5000/month and I have ₹1200 saved"
                style={styles.textarea}
              />

              {needsClarify && (
                <div style={styles.clarifyBox}>
                  <div style={{ fontSize: '14px', fontWeight: 700, marginBottom: '8px' }}>One quick follow-up</div>
                  <div style={{ fontSize: '14px', color: '#475569', marginBottom: '12px' }}>
                    How much do you usually get, and how often? (e.g. "₹1000 a month")
                  </div>
                  <input
                    value={clarify}
                    onChange={(e) => setClarify(e.target.value)}
                    placeholder="₹1000 per month"
                    style={{
                      width: '100%',
                      padding: '12px 14px',
                      borderRadius: '12px',
                      border: '1px solid rgba(255,255,255,0.12)',
                      fontSize: '15px',
                      outline: 'none',
                      background: '#111827',
                      color: '#F8FAFC',
                    }}
                  />
                </div>
              )}

              <div style={styles.sendRow}>
                <button
                  onClick={needsClarify ? handleClarifySubmit : handleSubmit}
                  disabled={needsClarify ? !clarify.trim() : !input.trim()}
                  style={{
                    ...styles.primaryButton,
                    opacity: needsClarify ? (clarify.trim() ? 1 : 0.6) : input.trim() ? 1 : 0.6,
                    cursor: needsClarify ? (clarify.trim() ? 'pointer' : 'not-allowed') : input.trim() ? 'pointer' : 'not-allowed',
                  }}
                >
                  {needsClarify ? 'Submit details' : 'Send'}
                </button>
                <button style={styles.button} onClick={startNewChat}>Clear / new chat</button>
              </div>
            </div>
          </main>
        </div>
      </div>

      <style>{`
        @keyframes popIn {
          0% { opacity: 0; transform: translateY(24px) scale(0.98); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
        textarea:focus, input:focus {
          border-color: rgba(255,255,255,0.24) !important;
        }
        button:hover {
          transform: translateY(-1px);
          background: rgba(255,255,255,0.12);
        }
      `}</style>
    </div>
  );
}
