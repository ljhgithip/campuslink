export type FeatureCategory = '学习成长' | '生活健康' | '趣味互动'
export type FeatureMeta = {
  id: string; name: string; icon: string; path: string
  category: FeatureCategory; desc: string; color: string
  badge?: string; order: number
}
export const FEATURE_REGISTRY: FeatureMeta[] = [
  { id:'notes', name:'课堂笔记', icon:'📝', path:'/notes', category:'学习成长', desc:'分课程记录笔记，支持标签检索', color:'#6366F1', order:1 },
  { id:'words', name:'单词本', icon:'🔤', path:'/words', category:'学习成长', desc:'四六级词汇背诵与进度', color:'#8B5CF6', order:2 },
  { id:'refs', name:'文献存档', icon:'📚', path:'/refs', category:'学习成长', desc:'个人文献条目与阅读笔记', color:'#0EA5E9', order:3 },
  { id:'mentor', name:'学长经验', icon:'🎓', path:'/mentor', category:'学习成长', desc:'学习/就业经验问答传承', color:'#14B8A6', order:4 },
  { id:'canteen', name:'食堂推荐', icon:'🍚', path:'/canteen', category:'生活健康', desc:'今天吃什么，菜品评分推荐', color:'#F59E0B', order:1 },
  { id:'diet', name:'饮食健身', icon:'🥗', path:'/diet', category:'生活健康', desc:'饮食记录与减脂计划', color:'#10B981', order:2 },
  { id:'checkin', name:'自律打卡', icon:'✅', path:'/checkin', category:'生活健康', desc:'健身/阅读/学习多类型打卡', color:'#22C55E', order:3 },
  { id:'duty', name:'值日提醒', icon:'📢', path:'/duty', category:'生活健康', desc:'值日排班与到期提醒', color:'#EC4899', order:4 },
  { id:'games', name:'小游戏区', icon:'🎮', path:'/games', category:'趣味互动', desc:'贪吃蛇/敲木鱼/功德排行榜', color:'#F43F5E', badge:'热', order:1 },
]
