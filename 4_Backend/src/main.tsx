import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App';
import { AuthProvider } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import { seedService } from './services/client';
import { API_MODE } from './services/mode';
import { startPolling, syncNow } from './services/remote';
import './index.css';

const root = ReactDOM.createRoot(document.getElementById('root')!);
const render = () =>
  root.render(
    <React.StrictMode>
      <HashRouter>
        <ToastProvider>
          <AuthProvider>
            <App />
          </AuthProvider>
        </ToastProvider>
      </HashRouter>
    </React.StrictMode>,
  );

async function start() {
  if (!API_MODE) {
    // Versão local: primeira execução popula os dados de demonstração no localStorage.
    seedService.initializeIfNeeded();
    return render();
  }
  // Versão com API: carrega do servidor os dados que o usuário pode ver e passa a atualizá-los periodicamente.
  try {
    await syncNow(true);
  } catch {
    root.render(
      <div style={{ fontFamily: 'sans-serif', maxWidth: 480, margin: '15vh auto', padding: 24, textAlign: 'center' }}>
        <h1 style={{ fontSize: 22 }}>Não foi possível conectar ao servidor</h1>
        <p style={{ color: '#555' }}>Verifique se a API do QueroFree está em execução e tente de novo.</p>
        <button onClick={() => location.reload()} style={{ marginTop: 12, padding: '10px 18px', fontSize: 16 }}>Tentar novamente</button>
      </div>,
    );
    return;
  }
  startPolling();
  render();
}
void start();
