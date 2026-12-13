import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { RealtimeProvider } from './context/RealtimeContext';
import { ChatProvider } from './context/ChatContext';
import { CallProvider } from './context/CallContext';
import { Layout } from './components/Layout';
import { CallScreen } from './components/CallScreen';
import { MessageSound } from './components/MessageSound';
import { AuthPage } from './pages/AuthPage';
import { Discover } from './pages/Discover';
import { PersonPage } from './pages/PersonPage';
import { ChatSplit, Chats } from './pages/Chats';
import { Calls } from './pages/Calls';
import { Me, Setup } from './pages/Me';

function SignedInApp() {
  return (
    <RealtimeProvider>
      <ChatProvider>
        <CallProvider>
          <Routes>
            <Route path="/setup" element={<Setup />} />
            {/* Just signed up: the sign-up page hands over to profile setup */}
            <Route path="/register" element={<Navigate to="/setup" replace />} />
            <Route element={<Layout />}>
              <Route path="/" element={<Discover />} />
              <Route path="/u/:id" element={<PersonPage />} />
              <Route path="/chats" element={<Chats />} />
              <Route path="/chat/:id" element={<ChatSplit />} />
              <Route path="/calls" element={<Calls />} />
              <Route path="/me" element={<Me />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <CallScreen />
          <MessageSound />
        </CallProvider>
      </ChatProvider>
    </RealtimeProvider>
  );
}

export default function App() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <img src="/pulse.svg" alt="Loading" className="h-14 w-14 animate-pulse rounded-2xl" />
      </div>
    );
  }
  if (!user) {
    return (
      <Routes>
        <Route path="/register" element={<AuthPage mode="register" />} />
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }
  return <SignedInApp />;
}
