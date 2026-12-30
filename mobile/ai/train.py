"""Train the small conditional word GRU. No customer data, network or API."""
from pathlib import Path
import torch, random, json
from torch import nn
Path('.cache/learn').mkdir(parents=True, exist_ok=True)
torch.manual_seed(725)
torch.set_num_threads(3)
random.seed(725)
# Original copy corpus. Spaces delimit tokens, vertical lines delimit variations.
intro=[
'晚饭 吃什么 ？|厨房里 又 冒起了 热气 。|忙了 一天 ， 回家 好好 吃顿饭 。|今天 想吃 点 家常的 。|好久 没有 和家人 慢慢 吃顿饭 了 。|有空 的时候 ， 我喜欢 在厨房 多待 一会儿 。|一家人 坐下来 ， 饭桌上 总有 说不完 的话 。|最惦记 的 ， 还是 家里 那口锅 。',
'想给 家里 捎点 什么 ？|有些 想念 ， 适合 带回家 。|走亲访友 ， 想送 点 用得上 的心意 。|难得 聚在一起 ， 想给 家人 加道菜 。|下次 回家 ， 带上 一份 食材 吧 。|惦记 一个人 ， 有时候 就是 想给他 做顿饭 。',
'今天 的主角 来了 ！|给大家 看看 今天 想推荐 的食材 。|厨房里 还缺 点什么 ？|这张图 留给 喜欢 下厨 的朋友 。|今天 想给 大家 介绍 一样 食材 。|来看看 ， 这回 你想 怎么吃 ？']
food=[
'干贝粥 干贝冬瓜汤 干贝蒸蛋 干贝炒饭 干贝豆腐羹',
'鱿鱼干炒芹菜 鱿鱼干排骨汤 鱿鱼干炒饭 鱿鱼干炖肉',
'海带排骨汤 海带炖豆腐 海带黄豆汤 海带炖牛肉',
'花胶鸡汤 花胶炖排骨 花胶瘦肉汤 花胶炖鸡',
'虾皮蒸蛋 虾皮冬瓜汤 虾皮炒青菜 虾皮萝卜汤',
'紫菜蛋花汤 紫菜饭团 紫菜馄饨汤 紫菜炒饭',
'家常菜 下饭小菜 家常小炒']
mid=[
'用 @ 做 一道 * ， 端上桌 趁热 吃 。|今天 轮到 @ 上桌 ， 我想 做 一道 * 。|说到 @ ， 你会 想起 哪道菜 ？ 我先 投 * 一票 。|家里 备点 @ ， 下回 就试试 * 吧 。|把 @ 写进 今天 的菜单 ， 来道 * 怎么样 ？',
'带上 @ ， 回家 一起 做 一道 * 。|把 @ 送给 爱下厨 的人 ， 也约好 一起 做顿 * 。|想把 @ 装进 行李 ， 回家 做 一道 * 。|这份 @ ， 等着 和家人 一起 做成 * 。',
'这次 是 @ 。 喜欢 做 * 的朋友 看过来 。|想试试 * ？ 今天 给你 推荐 @ 。|图里 是 @ ， 做道 * 怎么样 ？|今天 推荐 @ ， 下次 下厨 可以 试试 * 。']
end=[
'想看看 细节 ， 给我 留个言 。|想了解 @ ， 随时 找我 聊聊 。|你家 怎么做 ？ 评论里 聊聊 吧 。|想问 规格 和价格 ， 私信 我就好 。|有喜欢 的朋友 ， 可以 找我 问问 。',
'想送 给谁 ？ 我们 私信 聊聊 。|需要 了解 规格 ， 欢迎 私信 。|想给 家里 带一份 ， 可以 找我 问问 。|想知道 怎么选 ， 私信 和我 聊聊 。',
'想看 细节图 ， 评论区 叫我 。|需要 的朋友 ， 留言 告诉我 。|规格 和价格 可以 私信 问我 。|感兴趣 就来 聊聊 ， 我来 帮你 选 。|想了解 更多 ， 私信 我吧 。']
vocab=['<pad>','<start>','<end>']
def token(w):
 if w not in vocab:vocab.append(w)
 return vocab.index(w)
def seq(s):return [token(w) for w in s.split()]
dishes=[[token(w) for w in x.split()] for x in food]
def example(k,t):
 def choice(s):return random.choice(s[t].split('|'))
 return [1]+seq((choice(intro)+' '+choice(mid)+' '+choice(end)).replace('*',random.choice(food[k].split())))+[2]
examples=[]
for i in range(12000):
 k,t=random.randrange(7),random.randrange(3)
 examples.append((k,t,example(k,t)))
N=len(vocab)
D,H=36,80
class LM(nn.Module):
 def __init__(self):
  super().__init__()
  self.emb=nn.Embedding(N,D)
  self.gru=nn.GRU(D+10,H,batch_first=True)
  self.out=nn.Linear(H,N)
 def forward(self,x,c):
  hidden,_=self.gru(torch.cat([self.emb(x),c[:,None,:].expand(-1,x.shape[1],-1)],-1))
  return self.out(hidden)
m=LM()
optim=torch.optim.AdamW(m.parameters(),lr=0.009)
for i in range(1250):
 b=random.sample(examples,48)
 length=max(len(e[2]) for e in b)
 x=torch.tensor([s+[0]*(length-len(s)) for _,_,s in b])
 c=torch.zeros(len(b),10)
 for j,(k,t,_) in enumerate(b):c[j,k]=2;c[j,7+t]=2
 pred=m(x[:,:-1],c)
 loss=nn.functional.cross_entropy(pred.transpose(1,2),x[:,1:],ignore_index=0)
 optim.zero_grad()
 loss.backward()
 torch.nn.utils.clip_grad_norm_(m.parameters(),1)
 optim.step()
 if i%200==0:print(i,float(loss),flush=True)
out=Path('mobile/inference')
with open(out/'writer.bin','wb') as f:
 for p in m.parameters():f.write(p.detach().numpy().astype('<f4').tobytes())
with torch.no_grad():
 check=m(torch.tensor([[1]]),torch.tensor([[2.,0,0,0,0,0,0,2,0,0]]))
 Path('.cache/learn/logits.json').write_text(json.dumps(check[0,0].tolist()))
(out/'writer.json').write_text(json.dumps(dict(vocab=vocab,dishes=dishes,D=D,H=H),ensure_ascii=False))
print('parameters',sum(x.numel() for x in m.parameters()))
