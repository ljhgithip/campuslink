import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Wand2 } from 'lucide-react';
import * as db from '../data/db';
import type { Product } from '../types';
import { BUILDINGS, PICKUP_SPOTS } from '../lib/constants';
import { useSubmitGuard } from '../hooks/useSubmitGuard';
import {
  CRISIS_HELP_MESSAGE,
  moderateText,
  polishDescription,
  recordViolation,
  suggestPrice,
} from '../lib/ai';

const CATEGORIES = ['教材', '电子', '宿舍', '运动', '乐器'];

const toBase64Image = (svg: string) => `data:image/svg+xml;base64,${btoa(svg)}`;

const sampleImage = (from: string, to: string) =>
  toBase64Image(
    `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="180"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="240" height="180" fill="url(#g)"/><circle cx="186" cy="46" r="28" fill="#ffffff" opacity="0.22"/><rect x="0" y="130" width="240" height="50" fill="#000000" opacity="0.18"/></svg>`,
  );

const SAMPLE_IMAGES = [
  sampleImage('#fbbf24', '#f97316'),
  sampleImage('#60a5fa', '#6366f1'),
  sampleImage('#34d399', '#0d9488'),
  sampleImage('#f472b6', '#a855f7'),
];

export default function Publish() {
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [originalPrice, setOriginalPrice] = useState('');
  const [price, setPrice] = useState('');
  const [condition, setCondition] = useState(9);
  const [pickupSpot, setPickupSpot] = useState(BUILDINGS[0]);
  const [image, setImage] = useState('');
  const [hint, setHint] = useState('');
  const { busy, tryStart } = useSubmitGuard();

  const handleSuggestPrice = () => {
    const original = Number(originalPrice);
    if (!original || original <= 0) {
      setHint('请先填写有效的原价，我再帮你估价');
      return;
    }
    const [low, high] = suggestPrice(category, condition, original);
    setPrice(String(Math.round((low + high) / 2)));
    setHint(`AI 建议价 ¥${low} - ¥${high}，已填入中位价`);
  };

  const handlePolish = () => {
    const polished = polishDescription(title, desc);
    if (!desc.trim()) {
      setHint(polished);
      return;
    }
    setDesc(polished);
    setHint('描述已优化，可继续手动修改');
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!tryStart()) return;

    if (!title.trim()) {
      alert('请填写标题');
      return;
    }
    if (!desc.trim()) {
      alert('请填写描述');
      return;
    }

    const original = Number(originalPrice);
    const expected = Number(price);
    if (!original || original <= 0) {
      alert('请填写有效的原价');
      return;
    }
    if (!expected || expected <= 0) {
      alert('请填写有效的期望价');
      return;
    }

    const currentUserId = db.getCurrentUserId();
    try {
      db.assertNotBanned(currentUserId);
    } catch (error) {
      alert(error instanceof Error ? error.message : '账号禁言中，禁止发布');
      return;
    }

    const content = `${title}\n${desc}`;
    const moderation = moderateText(content);

    if (moderation.needHelp) {
      alert(CRISIS_HELP_MESSAGE);
    }

    if (moderation.level === 'ban' || moderation.level === 'delete') {
      recordViolation(currentUserId, content, moderation);
      db.loadAll();
      alert(`内容未通过审核：${moderation.reason}`);
      return;
    }

    if (moderation.level === 'warn') {
      recordViolation(currentUserId, content, moderation);
      db.loadAll();
      alert(`发布提醒：${moderation.reason}`);
    }

    const now = Date.now();
    const product: Product = {
      id: `p-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      title: title.trim(),
      desc: desc.trim(),
      category,
      price: expected,
      originalPrice: original,
      condition,
      pickupSpot,
      images: image ? [image] : [],
      sellerId: currentUserId,
      status: 'onSale',
      wantedCount: 0,
      createdAt: now,
    };

    const products = db.getCollection<Product>('products');
    db.saveCollection<Product>('products', [product, ...products]);
    db.loadAll();
    navigate(`/product/${product.id}`);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-gray-800">发布闲置</h1>
        <p className="mt-1 text-xs text-gray-400">认真描述，能更快遇到合适的同学。</p>
      </div>

      <div className="space-y-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-gray-100">
        <div>
          <label className="text-xs font-medium text-gray-500">标题</label>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="例如：九成新 iPad 第九代 64G"
            className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-gray-500">描述</label>
            <button
              type="button"
              onClick={handlePolish}
              className="flex items-center gap-1 text-[11px] font-medium text-blue-500"
            >
              <Wand2 size={13} />
              AI 优化描述
            </button>
          </div>
          <textarea
            value={desc}
            onChange={(event) => setDesc(event.target.value)}
            rows={4}
            placeholder="入手时间、成色、出手原因……"
            className="mt-1 w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div>
          <label className="text-xs font-medium text-gray-500">分类</label>
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-400"
          >
            {CATEGORIES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-medium text-gray-500">原价（元）</label>
            <input
              value={originalPrice}
              onChange={(event) => setOriginalPrice(event.target.value)}
              inputMode="decimal"
              placeholder="0"
              className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
            />
          </div>
          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-gray-500">期望价（元）</label>
              <button
                type="button"
                onClick={handleSuggestPrice}
                className="flex items-center gap-0.5 text-[11px] font-medium text-blue-500"
              >
                <Sparkles size={13} />
                AI 帮我定价
              </button>
            </div>
            <input
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              inputMode="decimal"
              placeholder="0"
              className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-medium text-gray-500">成新度</label>
            <select
              value={condition}
              onChange={(event) => setCondition(Number(event.target.value))}
              className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-400"
            >
              {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((value) => (
                <option key={value} value={value}>
                  {value}成新
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-gray-500">自提点</label>
            <select
              value={pickupSpot}
              onChange={(event) => setPickupSpot(event.target.value)}
              className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-400"
            >
              {BUILDINGS.map((building) => (
                <option key={building} value={building}>
                  {building}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-gray-500">校内碰面地点（快捷选择）</label>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {PICKUP_SPOTS.map((spot) => (
              <button
                key={spot}
                type="button"
                onClick={() => setPickupSpot(spot)}
                className={`rounded-full px-2.5 py-1 text-[11px] transition ${
                  pickupSpot === spot
                    ? 'bg-blue-600 font-medium text-white'
                    : 'bg-gray-50 text-gray-500 ring-1 ring-gray-200'
                }`}
              >
                {spot}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-gray-500">图片</label>
          <div className="mt-1 flex gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setImage('')}
              className={`flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-xl border text-xl transition ${
                image === ''
                  ? 'border-blue-400 bg-blue-50'
                  : 'border-gray-200 bg-gray-50'
              }`}
            >
              🎁
              <span className="mt-0.5 text-[10px] text-gray-400">默认</span>
            </button>
            {SAMPLE_IMAGES.map((src, index) => (
              <button
                key={src}
                type="button"
                onClick={() => setImage(src)}
                className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                  image === src ? 'border-blue-400' : 'border-transparent'
                }`}
              >
                <img
                  src={src}
                  alt={`示例图${index + 1}`}
                  className="h-full w-full object-cover"
                />
              </button>
            ))}
          </div>
        </div>

        {hint && <p className="text-[11px] leading-5 text-blue-500">{hint}</p>}
      </div>

      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-xl bg-blue-600 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-200 transition active:scale-[0.99] disabled:bg-gray-300 disabled:shadow-none"
      >
        {busy ? '发布中…' : '发布'}
      </button>
    </form>
  );
}
