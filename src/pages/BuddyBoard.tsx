import GenericList from '../components/GenericList';
import { buddies } from '../data/configs';

/** 搭子组队实体页：复用通用列表渲染，独立存储于 buddies 集合 */
export default function BuddyBoard() {
  return <GenericList {...buddies} />;
}
