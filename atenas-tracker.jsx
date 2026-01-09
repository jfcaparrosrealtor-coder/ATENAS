import React, { useState, useEffect } from 'react';

export default function AtenasTracker() {
  const [activities, setActivities] = useState([]);
  const [activeWalk, setActiveWalk] = useState(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [view, setView] = useState('main');
  const [isLoading, setIsLoading] = useState(true);
  const [feedbackMessage, setFeedbackMessage] = useState(null);

  // Load data from persistent storage
  useEffect(() => {
    const loadData = async () => {
      try {
        const activitiesResult = await window.storage.get('atenas-activities');
        if (activitiesResult?.value) {
          setActivities(JSON.parse(activitiesResult.value));
        }
      } catch (e) {
        console.log('No previous activities found');
      }

      try {
        const walkResult = await window.storage.get('atenas-active-walk');
        if (walkResult?.value) {
          setActiveWalk(JSON.parse(walkResult.value));
        }
      } catch (e) {
        console.log('No active walk found');
      }
      
      setIsLoading(false);
    };
    loadData();
  }, []);

  // Save activities to storage
  const saveActivities = async (newActivities) => {
    setActivities(newActivities);
    try {
      await window.storage.set('atenas-activities', JSON.stringify(newActivities));
    } catch (e) {
      console.error('Error saving activities:', e);
    }
  };

  // Save active walk to storage
  const saveActiveWalk = async (walk) => {
    setActiveWalk(walk);
    try {
      if (walk) {
        await window.storage.set('atenas-active-walk', JSON.stringify(walk));
      } else {
        await window.storage.delete('atenas-active-walk');
      }
    } catch (e) {
      console.error('Error saving walk state:', e);
    }
  };

  // Timer effect
  useEffect(() => {
    let interval;
    if (activeWalk) {
      interval = setInterval(() => {
        setElapsedTime(Math.floor((Date.now() - activeWalk.startTime) / 1000));
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [activeWalk]);

  // Feedback message auto-hide
  useEffect(() => {
    if (feedbackMessage) {
      const timer = setTimeout(() => setFeedbackMessage(null), 2000);
      return () => clearTimeout(timer);
    }
  }, [feedbackMessage]);

  const formatTime = (seconds) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hrs > 0) {
      return `${hrs}h ${mins}m`;
    }
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatDate = (timestamp) => {
    const date = new Date(timestamp);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) {
      return 'Hoy';
    } else if (date.toDateString() === yesterday.toDateString()) {
      return 'Ayer';
    } else {
      return date.toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' });
    }
  };

  const formatTimeOfDay = (timestamp) => {
    return new Date(timestamp).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
  };

  const showFeedback = (message) => {
    setFeedbackMessage(message);
  };

  const addActivity = (type, duration = null) => {
    const newActivity = {
      id: Date.now(),
      type,
      timestamp: Date.now(),
      duration
    };
    saveActivities([newActivity, ...activities]);
  };

  const handleFood = () => {
    addActivity('food');
    showFeedback('🍽️ ¡Comida registrada!');
  };

  const handlePlay = () => {
    addActivity('play');
    showFeedback('🎾 ¡Juego registrado!');
  };

  const handleWalk = () => {
    if (activeWalk) {
      const duration = Math.floor((Date.now() - activeWalk.startTime) / 1000);
      addActivity('walk', duration);
      saveActiveWalk(null);
      setElapsedTime(0);
      showFeedback(`🌙 Paseo de ${formatTime(duration)} registrado`);
    } else {
      saveActiveWalk({ startTime: Date.now() });
      showFeedback('🌙 ¡Atenas salió!');
    }
  };

  const getWeekStats = () => {
    const oneWeekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const weekActivities = activities.filter(a => a.timestamp > oneWeekAgo);
    
    const foodCount = weekActivities.filter(a => a.type === 'food').length;
    const playCount = weekActivities.filter(a => a.type === 'play').length;
    const walks = weekActivities.filter(a => a.type === 'walk');
    const walkCount = walks.length;
    const totalWalkSeconds = walks.reduce((sum, w) => sum + (w.duration || 0), 0);
    
    const walkDays = new Set(walks.map(w => new Date(w.timestamp).toDateString())).size;

    return { foodCount, playCount, walkCount, totalWalkSeconds, walkDays };
  };

  const getTodayActivities = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return activities.filter(a => a.timestamp >= today.getTime());
  };

  const getActivityIcon = (type) => {
    switch (type) {
      case 'food': return '🍽️';
      case 'walk': return '🌙';
      case 'play': return '🎾';
      default: return '📝';
    }
  };

  const getActivityLabel = (type) => {
    switch (type) {
      case 'food': return 'Comida';
      case 'walk': return 'Paseo';
      case 'play': return 'Juego';
      default: return 'Actividad';
    }
  };

  const stats = getWeekStats();
  const todayActivities = getTodayActivities();

  if (isLoading) {
    return (
      <div style={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'white',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>🐱</div>
          <div>Cargando...</div>
        </div>
      </div>
    );
  }

  // History View
  if (view === 'history') {
    const groupedActivities = activities.reduce((groups, activity) => {
      const date = new Date(activity.timestamp).toDateString();
      if (!groups[date]) groups[date] = [];
      groups[date].push(activity);
      return groups;
    }, {});

    return (
      <div style={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)',
        padding: '1.5rem',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        color: 'white'
      }}>
        <button
          onClick={() => setView('main')}
          style={{
            background: 'rgba(255,255,255,0.1)',
            border: 'none',
            color: 'white',
            padding: '0.75rem 1.5rem',
            borderRadius: '2rem',
            fontSize: '1rem',
            cursor: 'pointer',
            marginBottom: '1.5rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem'
          }}
        >
          ← Volver
        </button>

        <h2 style={{ margin: '0 0 1.5rem 0', fontWeight: '600' }}>📅 Historial de Atenas</h2>

        {/* Week Stats Card */}
        <div style={{
          background: 'rgba(255,255,255,0.05)',
          borderRadius: '1rem',
          padding: '1.25rem',
          marginBottom: '1.5rem'
        }}>
          <h3 style={{ margin: '0 0 1rem 0', fontSize: '0.9rem', opacity: 0.7, fontWeight: '500' }}>
            Resumen semanal
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem' }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '1.5rem' }}>🍽️</div>
              <div style={{ fontSize: '1.5rem', fontWeight: '700' }}>{stats.foodCount}</div>
              <div style={{ fontSize: '0.75rem', opacity: 0.6 }}>comidas</div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '1.5rem' }}>🌙</div>
              <div style={{ fontSize: '1.5rem', fontWeight: '700' }}>{stats.walkCount}</div>
              <div style={{ fontSize: '0.75rem', opacity: 0.6 }}>
                {stats.walkDays} días
              </div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '1.5rem' }}>🎾</div>
              <div style={{ fontSize: '1.5rem', fontWeight: '700' }}>{stats.playCount}</div>
              <div style={{ fontSize: '0.75rem', opacity: 0.6 }}>juegos</div>
            </div>
          </div>
          {stats.totalWalkSeconds > 0 && (
            <div style={{
              marginTop: '1rem',
              paddingTop: '1rem',
              borderTop: '1px solid rgba(255,255,255,0.1)',
              textAlign: 'center'
            }}>
              <span style={{ opacity: 0.7 }}>Tiempo total afuera: </span>
              <span style={{ fontWeight: '600', color: '#a8edea' }}>
                {formatTime(stats.totalWalkSeconds)}
              </span>
            </div>
          )}
        </div>

        {/* Activity List */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {Object.entries(groupedActivities).map(([date, dayActivities]) => (
            <div key={date}>
              <h4 style={{ 
                margin: '0 0 0.5rem 0', 
                fontSize: '0.85rem', 
                opacity: 0.6,
                fontWeight: '500'
              }}>
                {formatDate(dayActivities[0].timestamp)}
              </h4>
              <div style={{
                background: 'rgba(255,255,255,0.05)',
                borderRadius: '0.75rem',
                overflow: 'hidden'
              }}>
                {dayActivities.map((activity, idx) => (
                  <div
                    key={activity.id}
                    style={{
                      padding: '0.875rem 1rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.75rem',
                      borderBottom: idx < dayActivities.length - 1 ? '1px solid rgba(255,255,255,0.05)' : 'none'
                    }}
                  >
                    <span style={{ fontSize: '1.25rem' }}>{getActivityIcon(activity.type)}</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: '500' }}>{getActivityLabel(activity.type)}</div>
                      {activity.duration && (
                        <div style={{ fontSize: '0.8rem', opacity: 0.6 }}>
                          ⏱️ {formatTime(activity.duration)}
                        </div>
                      )}
                    </div>
                    <div style={{ fontSize: '0.85rem', opacity: 0.5 }}>
                      {formatTimeOfDay(activity.timestamp)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
          {activities.length === 0 && (
            <div style={{ textAlign: 'center', padding: '3rem 2rem', opacity: 0.5 }}>
              <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>📝</div>
              <div>No hay actividades registradas aún</div>
              <div style={{ fontSize: '0.85rem', marginTop: '0.5rem' }}>
                ¡Empieza registrando la primera!
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Main View
  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)',
      padding: '2rem 1.5rem',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      color: 'white',
      display: 'flex',
      flexDirection: 'column',
      position: 'relative'
    }}>
      {/* Feedback Toast */}
      {feedbackMessage && (
        <div style={{
          position: 'fixed',
          top: '2rem',
          left: '50%',
          transform: 'translateX(-50%)',
          background: 'rgba(0,0,0,0.9)',
          padding: '0.875rem 1.5rem',
          borderRadius: '2rem',
          fontSize: '0.95rem',
          fontWeight: '500',
          zIndex: 1000,
          boxShadow: '0 4px 20px rgba(0,0,0,0.3)',
          animation: 'fadeIn 0.2s ease'
        }}>
          {feedbackMessage}
        </div>
      )}

      {/* Header */}
      <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
        <div style={{ fontSize: '4rem', marginBottom: '0.5rem' }}>🐱</div>
        <h1 style={{ margin: 0, fontSize: '2rem', fontWeight: '700' }}>Atenas</h1>
        <p style={{ margin: '0.25rem 0 0 0', opacity: 0.6, fontSize: '0.9rem' }}>
          {new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })}
        </p>
      </div>

      {/* Timer display when walk is active */}
      {activeWalk && (
        <div style={{
          background: 'linear-gradient(135deg, rgba(147, 112, 219, 0.2), rgba(102, 126, 234, 0.2))',
          borderRadius: '1.25rem',
          padding: '1.25rem',
          textAlign: 'center',
          marginBottom: '1.5rem',
          border: '2px solid rgba(147, 112, 219, 0.4)'
        }}>
          <div style={{ fontSize: '0.9rem', opacity: 0.9, marginBottom: '0.25rem' }}>
            🌙 Atenas está afuera
          </div>
          <div style={{ 
            fontSize: '3rem', 
            fontWeight: '700', 
            fontVariantNumeric: 'tabular-nums',
            letterSpacing: '0.02em'
          }}>
            {formatTime(elapsedTime)}
          </div>
        </div>
      )}

      {/* Main action buttons */}
      <div style={{ 
        display: 'flex', 
        flexDirection: 'column', 
        gap: '1rem',
        flex: 1
      }}>
        {/* Food button */}
        <button
          onClick={handleFood}
          style={{
            background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
            border: 'none',
            borderRadius: '1.25rem',
            padding: '1.5rem',
            color: 'white',
            fontSize: '1.25rem',
            fontWeight: '600',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.75rem',
            boxShadow: '0 4px 20px rgba(240, 147, 251, 0.35)',
            transition: 'transform 0.1s ease, box-shadow 0.1s ease',
            WebkitTapHighlightColor: 'transparent'
          }}
        >
          <span style={{ fontSize: '2rem' }}>🍽️</span>
          Comida
        </button>

        {/* Walk button */}
        <button
          onClick={handleWalk}
          style={{
            background: activeWalk 
              ? 'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)'
              : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            border: 'none',
            borderRadius: '1.25rem',
            padding: '1.5rem',
            color: activeWalk ? '#1a1a2e' : 'white',
            fontSize: '1.25rem',
            fontWeight: '600',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.75rem',
            boxShadow: activeWalk 
              ? '0 4px 20px rgba(168, 237, 234, 0.45)'
              : '0 4px 20px rgba(102, 126, 234, 0.35)',
            transition: 'transform 0.1s ease, box-shadow 0.1s ease',
            WebkitTapHighlightColor: 'transparent'
          }}
        >
          <span style={{ fontSize: '2rem' }}>🌙</span>
          {activeWalk ? '¡Regresó!' : 'Paseo'}
        </button>

        {/* Play button */}
        <button
          onClick={handlePlay}
          style={{
            background: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
            border: 'none',
            borderRadius: '1.25rem',
            padding: '1.5rem',
            color: 'white',
            fontSize: '1.25rem',
            fontWeight: '600',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.75rem',
            boxShadow: '0 4px 20px rgba(79, 172, 254, 0.35)',
            transition: 'transform 0.1s ease, box-shadow 0.1s ease',
            WebkitTapHighlightColor: 'transparent'
          }}
        >
          <span style={{ fontSize: '2rem' }}>🎾</span>
          Juego
        </button>
      </div>

      {/* Today's summary */}
      <div style={{
        background: 'rgba(255,255,255,0.05)',
        borderRadius: '1rem',
        padding: '1rem 1.25rem',
        marginTop: '1.5rem'
      }}>
        <div style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center',
          marginBottom: '0.75rem'
        }}>
          <span style={{ fontSize: '0.9rem', fontWeight: '500' }}>Hoy</span>
          <button
            onClick={() => setView('history')}
            style={{
              background: 'none',
              border: 'none',
              color: '#4facfe',
              fontSize: '0.85rem',
              cursor: 'pointer',
              padding: '0.25rem',
              fontWeight: '500'
            }}
          >
            Ver historial →
          </button>
        </div>
        <div style={{ display: 'flex', gap: '2rem', justifyContent: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '1.25rem' }}>🍽️</span>
            <span style={{ fontWeight: '600', fontSize: '1.1rem' }}>
              {todayActivities.filter(a => a.type === 'food').length}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '1.25rem' }}>🌙</span>
            <span style={{ fontWeight: '600', fontSize: '1.1rem' }}>
              {todayActivities.filter(a => a.type === 'walk').length}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '1.25rem' }}>🎾</span>
            <span style={{ fontWeight: '600', fontSize: '1.1rem' }}>
              {todayActivities.filter(a => a.type === 'play').length}
            </span>
          </div>
        </div>
      </div>

      {/* Week stats footer */}
      <div style={{
        marginTop: '1rem',
        padding: '0.75rem',
        textAlign: 'center',
        fontSize: '0.8rem',
        opacity: 0.5
      }}>
        Esta semana: {stats.walkCount} paseos • {formatTime(stats.totalWalkSeconds)} afuera • {stats.walkDays} días
      </div>
    </div>
  );
}
