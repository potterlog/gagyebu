import { useState } from 'react';
import { addMonths, currentYm, won } from '../format.js';
import { PAYS, summarize, useStore } from '../store.jsx';

const PAY_COLORS = { card: '#9cc0ff', account: '#7fd1c1', cash: '#ffd38a', none: 'rgba(184, 194, 216, 0.45)' };
import MonthNav from './MonthNav.jsx';

// 가계부 탭 안에서 '통계' 보기로 쓰일 때는 embedded = true, 달은 가계부 탭의 달을 따른다.
export default function Stats({ ym: outerYm, embedded = false }) {
  const { transactions, catById } = useStore();
  const [ownYm, setYm] = useState(currentYm());
  const ym = outerYm ?? ownYm;

  const month = transactions.filter((t) => t.date.startsWith(ym));
  const prevYm = addMonths(ym, -1);
  const prev = transactions.filter((t) => t.date.startsWith(prevYm));
  const s = summarize(month, catById);
  const p = summarize(prev, catById);
  const diff = s.spend - p.spend;

  const byCat = {};
  for (const t of month) {
    if (t.type === 'income') continue;
    byCat[t.categoryId] = (byCat[t.categoryId] || 0) + t.amount;
  }
  const rows = Object.entries(byCat)
    .map(([id, amount]) => ({ cat: catById[id], amount }))
    .sort((a, b) => b.amount - a.amount);
  const spendRows = rows.filter((r) => !r.cat?.saving);
  const saveRows = rows.filter((r) => r.cat?.saving);
  const max = Math.max(1, ...spendRows.map((r) => r.amount));

  // 결제 수단별 소비 (저축·투자 분류는 빼서 '소비 합계'와 맞춘다)
  const pay = { card: 0, account: 0, cash: 0, none: 0 };
  const payCount = { card: 0, account: 0, cash: 0, none: 0 };
  let cardInstallment = 0;
  for (const t of month) {
    if (t.type === 'income' || catById[t.categoryId]?.saving) continue;
    const k = PAYS[t.pay] ? t.pay : 'none';
    pay[k] += t.amount;
    payCount[k] += 1;
    if (k === 'card' && t.installmentId) cardInstallment += t.amount;
  }
  const payRows = ['card', 'account', 'cash', 'none'].filter((k) => payCount[k] > 0);
  const payTotal = payRows.reduce((sum, k) => sum + pay[k], 0);

  const Wrap = embedded ? 'div' : 'section';
  return (
    <Wrap className={embedded ? 'stats-embedded' : 'screen'}>
      {!embedded && <MonthNav ym={ym} onChange={setYm} />}

      <div className="stat-lead">
        <p className="home-label">소비 합계</p>
        <p className="stat-amount">{won(s.spend)}</p>
        {prev.length > 0 && (
          <p className="home-sub">
            지난달보다 {won(Math.abs(diff))} {diff > 0 ? '더 썼어요' : diff < 0 ? '덜 썼어요' : '같아요'}
          </p>
        )}
      </div>

      <h3 className="list-title">어디에 썼나</h3>
      {spendRows.length ? (
        <ul className="bars">
          {spendRows.map(({ cat, amount }) => (
            <li key={cat?.id ?? 'none'}>
              <div className="bar-label">
                <span>
                  {cat?.name ?? '분류 없음'}
                  {cat?.group === 'fixed' && <i className="pb-tag">고정</i>}
                </span>
                <span className="bar-val">
                  {won(amount)} <small>{Math.round((amount / s.spend) * 100)}%</small>
                </span>
              </div>
              <div className="bar-track" aria-hidden="true">
                <span style={{ width: `${(amount / max) * 100}%` }} className={cat?.group === 'fixed' ? 'fixed' : ''} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="passbook-empty">이 달에는 소비 기록이 없어요.</p>
      )}

      {payRows.length > 0 && (
        <>
          <h3 className="list-title">어떻게 결제했나</h3>
          <div className="bars pay-block">
          {payTotal > 0 && (
            <div className="mix-bar pay-mix" role="img" aria-label="결제 수단 비중">
              {payRows.map((k) => (
                <span key={k} style={{ flex: pay[k], background: PAY_COLORS[k] }} />
              ))}
            </div>
          )}
          <ul className="pay-stats">
            {payRows.map((k) => (
              <li key={k}>
                <i style={{ background: PAY_COLORS[k] }} />
                <span className="ps-name">
                  {PAYS[k] ?? '결제 수단 없음'}
                  <small>
                    {payCount[k]}건{k === 'card' && cardInstallment > 0 ? ` · 할부 ${won(cardInstallment)} 포함` : ''}
                  </small>
                </span>
                <span className="bar-val">
                  {won(pay[k])} {payTotal > 0 && <small>{Math.round((pay[k] / payTotal) * 100)}%</small>}
                </span>
              </li>
            ))}
          </ul>
          </div>
        </>
      )}

      {saveRows.length > 0 && (
        <>
          <h3 className="list-title">저축·투자로 모은 돈</h3>
          <ul className="plain-rows">
            {saveRows.map(({ cat, amount }) => (
              <li key={cat.id}>
                <span>{cat.name}</span>
                <span className="t-in">{won(amount)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Wrap>
  );
}
