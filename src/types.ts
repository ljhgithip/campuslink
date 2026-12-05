// ===== 身份与会话 =====
export interface User {
  id: string; name: string; avatar: string; studentId: string;
  credit: number; role: 'buyer' | 'seller' | 'both';
  violationCount: number; bannedUntil?: number;
}
export interface Session { currentUserId: string }

// ===== 商品三态状态机 =====
export type ProductStatus = 'onSale' | 'negotiating' | 'sold';
export interface Product {
  id: string; title: string; desc: string; category: string;
  price: number; originalPrice: number; condition: number;
  pickupSpot: string; images: string[];
  sellerId: string; status: ProductStatus;
  wantedCount: number; createdAt: number;
}

// ===== 聊天 =====
export interface Conversation {
  id: string; type: 'private' | 'channel'; members: string[];
  productId?: string; lastMessage: string; updatedAt: number;
}
export interface Message {
  id: string; conversationId: string; senderId: string;
  type: 'text' | 'product' | 'system'; content: string;
  isRead: boolean; createdAt: number;
}
export interface Channel { id: string; name: string; icon: string; members: string[] }
export interface Review {
  id: string; targetId: string; fromId: string; rating: number;
  comment: string; createdAt: number;
}
export const clampCredit = (n: number) => Math.max(0, Math.min(150, n));

// ===== 情感专区 =====
export type Mood = '开心' | 'emo' | '焦虑' | '迷茫' | '期待' | '平静';
export interface MoodPost {
  id: string; authorId: string; mood: Mood; content: string;
  anonymous: boolean; createdAt: number;
  replies: { id: string; authorId: string; content: string; createdAt: number; deleted?: boolean }[];
}
// ===== 风景专区 =====
export interface SceneryPost {
  id: string; authorId: string; title: string; content: string;
  image: string; location: string; tags: string[]; likes: string[];
  comments: { id: string; authorId: string; content: string; createdAt: number; deleted?: boolean }[];
  createdAt: number;
}
// ===== 求购专区 =====
export interface WantPost {
  id: string; authorId: string; title: string; budget: number;
  desc: string; deadline: string; createdAt: number;
}
// ===== 收藏 =====
export interface Favorite {
  id: string; userId: string; productId: string; ts: number;
}
// ===== 好友 =====
export interface Friend {
  id: string; userId: string; friendId: string; ts: number;
}
export interface FriendRequest {
  id: string; fromId: string; toId: string;
  status: 'pending' | 'accepted' | 'rejected'; ts: number;
}
// ===== 搜索历史 =====
export interface SearchHistoryItem {
  id: string; keyword: string; createdAt: number;
}
// ===== 本地智能体会话 =====
export type AgentChatRole = 'user' | 'agent';
export type AgentEmotion = 'idle' | 'thinking' | 'happy' | 'caring' | 'soothing';
export interface AgentChat {
  id: string; userId: string; role: AgentChatRole;
  text: string; thinking?: string; ts: number;
  emotion?: AgentEmotion; care?: boolean;
}
// ===== AI 内容审核 =====
export type ViolationLevel = 'none' | 'warn' | 'delete' | 'ban';
export interface ModerationResult {
  level: ViolationLevel; reason: string; hitWords: string[];
  suggestion: string; needHelp?: boolean;
}
export interface ViolationRecord {
  id: string; userId: string; content: string;
  level: ViolationLevel; reason: string; createdAt: number; handled: boolean;
}
