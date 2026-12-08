import type { WordItem } from '../types';

/**
 * 内置示例词库（CET4 24 + CET6 16），仅为演示，非完整收录。
 * 仅当 wordBook 集合为空时整体写入一次，之后可在集合内自行扩充。
 */
export const WORD_SEED: WordItem[] = [
  // ===== CET4（24）=====
  { id: 'w-cet4-01', level: 'CET4', word: 'abandon', phonetic: '/əˈbændən/', meaning: '放弃；抛弃', example: 'He had to abandon the plan due to lack of funds.' },
  { id: 'w-cet4-02', level: 'CET4', word: 'ability', phonetic: '/əˈbɪləti/', meaning: '能力；才能', example: 'She has the ability to solve complex problems.' },
  { id: 'w-cet4-03', level: 'CET4', word: 'absorb', phonetic: '/əbˈsɔːrb/', meaning: '吸收；使专心', example: 'Plants absorb water through their roots.' },
  { id: 'w-cet4-04', level: 'CET4', word: 'academic', phonetic: '/ˌækəˈdemɪk/', meaning: '学术的；学院的', example: 'His academic performance improved greatly this term.' },
  { id: 'w-cet4-05', level: 'CET4', word: 'accurate', phonetic: '/ˈækjərət/', meaning: '准确的；精确的', example: 'Please give me an accurate figure.' },
  { id: 'w-cet4-06', level: 'CET4', word: 'achieve', phonetic: '/əˈtʃiːv/', meaning: '达到；实现', example: 'She worked hard to achieve her goal.' },
  { id: 'w-cet4-07', level: 'CET4', word: 'adapt', phonetic: '/əˈdæpt/', meaning: '适应；改编', example: 'You must adapt to the new environment quickly.' },
  { id: 'w-cet4-08', level: 'CET4', word: 'admire', phonetic: '/ədˈmaɪər/', meaning: '钦佩；欣赏', example: 'I admire her courage and honesty.' },
  { id: 'w-cet4-09', level: 'CET4', word: 'advantage', phonetic: '/ədˈvæntɪdʒ/', meaning: '优势；有利条件', example: 'Speaking two languages is a big advantage.' },
  { id: 'w-cet4-10', level: 'CET4', word: 'afford', phonetic: '/əˈfɔːrd/', meaning: '买得起；承担得起', example: 'We cannot afford a new car right now.' },
  { id: 'w-cet4-11', level: 'CET4', word: 'agriculture', phonetic: '/ˈæɡrɪkʌltʃər/', meaning: '农业', example: 'Agriculture is vital to the local economy.' },
  { id: 'w-cet4-12', level: 'CET4', word: 'analyze', phonetic: '/ˈænəlaɪz/', meaning: '分析', example: "Let's analyze the data before making a decision." },
  { id: 'w-cet4-13', level: 'CET4', word: 'ancient', phonetic: '/ˈeɪnʃənt/', meaning: '古代的；古老的', example: 'We visited an ancient temple in the mountains.' },
  { id: 'w-cet4-14', level: 'CET4', word: 'anxious', phonetic: '/ˈæŋkʃəs/', meaning: '焦虑的；渴望的', example: 'She felt anxious about the exam results.' },
  { id: 'w-cet4-15', level: 'CET4', word: 'appreciate', phonetic: '/əˈpriːʃieɪt/', meaning: '感激；欣赏', example: 'I really appreciate your help.' },
  { id: 'w-cet4-16', level: 'CET4', word: 'approach', phonetic: '/əˈproʊtʃ/', meaning: '方法；接近', example: 'We need a new approach to this problem.' },
  { id: 'w-cet4-17', level: 'CET4', word: 'appropriate', phonetic: '/əˈproʊpriət/', meaning: '适当的；合适的', example: 'Wear appropriate clothes for the interview.' },
  { id: 'w-cet4-18', level: 'CET4', word: 'argue', phonetic: '/ˈɑːrɡjuː/', meaning: '争论；主张', example: 'They often argue about money.' },
  { id: 'w-cet4-19', level: 'CET4', word: 'arrange', phonetic: '/əˈreɪndʒ/', meaning: '安排；整理', example: 'I will arrange a meeting for next week.' },
  { id: 'w-cet4-20', level: 'CET4', word: 'attitude', phonetic: '/ˈætɪtuːd/', meaning: '态度；看法', example: 'A positive attitude helps you succeed.' },
  { id: 'w-cet4-21', level: 'CET4', word: 'available', phonetic: '/əˈveɪləbl/', meaning: '可获得的；有空的', example: 'The tickets are still available online.' },
  { id: 'w-cet4-22', level: 'CET4', word: 'average', phonetic: '/ˈævərɪdʒ/', meaning: '平均的；普通的', example: 'The average temperature here is 20 degrees.' },
  { id: 'w-cet4-23', level: 'CET4', word: 'avoid', phonetic: '/əˈvɔɪd/', meaning: '避免；躲开', example: 'Try to avoid making the same mistake.' },
  { id: 'w-cet4-24', level: 'CET4', word: 'balance', phonetic: '/ˈbæləns/', meaning: '平衡；余额', example: "It's hard to balance work and study." },

  // ===== CET6（16）=====
  { id: 'w-cet6-01', level: 'CET6', word: 'abolish', phonetic: '/əˈbɑːlɪʃ/', meaning: '废除；取消', example: 'The government decided to abolish the old law.' },
  { id: 'w-cet6-02', level: 'CET6', word: 'abrupt', phonetic: '/əˈbrʌpt/', meaning: '突然的；生硬的', example: 'The meeting came to an abrupt end.' },
  { id: 'w-cet6-03', level: 'CET6', word: 'accelerate', phonetic: '/əkˈseləreɪt/', meaning: '加速；促进', example: 'The car accelerated smoothly onto the highway.' },
  { id: 'w-cet6-04', level: 'CET6', word: 'acknowledge', phonetic: '/əkˈnɑːlɪdʒ/', meaning: '承认；致谢', example: 'He refused to acknowledge his mistake.' },
  { id: 'w-cet6-05', level: 'CET6', word: 'acquire', phonetic: '/əˈkwaɪər/', meaning: '获得；习得', example: 'Children acquire language very quickly.' },
  { id: 'w-cet6-06', level: 'CET6', word: 'adequate', phonetic: '/ˈædɪkwət/', meaning: '足够的；适当的', example: 'The room was adequate for a small meeting.' },
  { id: 'w-cet6-07', level: 'CET6', word: 'advocate', phonetic: '/ˈædvəkeɪt/', meaning: '提倡；拥护者', example: 'Many experts advocate a healthier lifestyle.' },
  { id: 'w-cet6-08', level: 'CET6', word: 'aesthetic', phonetic: '/esˈθetɪk/', meaning: '审美的；美学的', example: 'The building has great aesthetic value.' },
  { id: 'w-cet6-09', level: 'CET6', word: 'ambiguous', phonetic: '/æmˈbɪɡjuəs/', meaning: '模棱两可的', example: 'His answer was deliberately ambiguous.' },
  { id: 'w-cet6-10', level: 'CET6', word: 'anticipate', phonetic: '/ænˈtɪsɪpeɪt/', meaning: '预期；预料', example: 'We anticipate a rise in demand next year.' },
  { id: 'w-cet6-11', level: 'CET6', word: 'arbitrary', phonetic: '/ˈɑːrbɪtreri/', meaning: '任意的；武断的', example: 'The decision seemed completely arbitrary.' },
  { id: 'w-cet6-12', level: 'CET6', word: 'assess', phonetic: '/əˈses/', meaning: '评估；评定', example: "Teachers assess students' progress regularly." },
  { id: 'w-cet6-13', level: 'CET6', word: 'assumption', phonetic: '/əˈsʌmpʃn/', meaning: '假设；假定', example: 'Your argument rests on a false assumption.' },
  { id: 'w-cet6-14', level: 'CET6', word: 'authentic', phonetic: '/ɔːˈθentɪk/', meaning: '真实的；地道的', example: 'This is an authentic Italian restaurant.' },
  { id: 'w-cet6-15', level: 'CET6', word: 'bewilder', phonetic: '/bɪˈwɪldər/', meaning: '使迷惑', example: 'The complicated rules bewildered the newcomers.' },
  { id: 'w-cet6-16', level: 'CET6', word: 'coherent', phonetic: '/koʊˈhɪrənt/', meaning: '连贯的；一致的', example: 'She gave a clear and coherent explanation.' },
];
