import { useEffect, useRef } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Home from './pages/Home';
import Market from './pages/Market';
import ProductDetail from './pages/ProductDetail';
import Publish from './pages/Publish';
import ChatList from './pages/ChatList';
import ChatRoom from './pages/ChatRoom';
import Profile from './pages/Profile';
import MyLists from './pages/MyLists';
import Services from './pages/Services';
import ServiceList from './pages/ServiceList';
import BuddyBoard from './pages/BuddyBoard';
import TextbookHelper from './pages/TextbookHelper';
import MoodSquare from './pages/MoodSquare';
import ScenerySquare from './pages/ScenerySquare';
import SeatFinder from './pages/SeatFinder';
import ComingSoon from './pages/ComingSoon';
import Notes from './pages/Notes';
import Words from './pages/Words';
import Refs from './pages/Refs';
import Mentor from './pages/Mentor';
import Canteen from './pages/Canteen';
import Diet from './pages/Diet';
import Checkin from './pages/Checkin';
import Duty from './pages/Duty';
import AgentChat from './components/AgentChat';
import { runSelfCheck } from './lib/selfCheck';

export const ROUTES = [
  '/',
  '/market',
  '/product/:id',
  '/publish',
  '/chat',
  '/chat/:id',
  '/agent',
  '/profile',
  '/profile/lists/:type',
  '/services',
  '/services/:id',
  '/buddies',
  '/textbooks',
  '/mood',
  '/scenery',
  '/seats',
  '/notes',
  '/words',
  '/refs',
  '/mentor',
  '/canteen',
  '/diet',
  '/checkin',
  '/duty',
  '/games',
];

export default function App() {
  const checked = useRef(false);

  useEffect(() => {
    if (checked.current) return;
    checked.current = true;
    runSelfCheck(ROUTES);
  }, []);

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="market" element={<Market />} />
        <Route path="product/:id" element={<ProductDetail />} />
        <Route path="publish" element={<Publish />} />
        <Route path="chat" element={<ChatList />} />
        <Route path="chat/:id" element={<ChatRoom />} />
        <Route path="agent" element={<AgentChat />} />
        <Route path="profile" element={<Profile />} />
        <Route path="profile/lists/:type" element={<MyLists />} />
        <Route path="services" element={<Services />} />
        <Route path="services/:id" element={<ServiceList />} />
        <Route path="buddies" element={<BuddyBoard />} />
        <Route path="textbooks" element={<TextbookHelper />} />
        <Route path="mood" element={<MoodSquare />} />
        <Route path="scenery" element={<ScenerySquare />} />
        <Route path="seats" element={<SeatFinder />} />
        <Route path="notes" element={<Notes />} />
        <Route path="words" element={<Words />} />
        <Route path="refs" element={<Refs />} />
        <Route path="mentor" element={<Mentor />} />
        <Route path="canteen" element={<Canteen />} />
        <Route path="diet" element={<Diet />} />
        <Route path="checkin" element={<Checkin />} />
        <Route path="duty" element={<Duty />} />
        <Route path="games" element={<ComingSoon />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
