import {Link} from 'react-router-dom';
import {api} from '../api/client';
import {useResource} from '../hooks/useResource';
import {Button,Empty,Icon,LetterScene,PageHeading,Spinner,css} from '../ui';

export default function LettersPage(){
  const catalog=useResource(api.letters);
  const heading=<PageHeading eyebrow="Русский дактильный алфавит" title="Каждая буква — новый навык." text="Выбирай, пробуй, возвращайся к сложному."/>;
  if(catalog.loading)return <>{heading}<Spinner label="Загружаем буквы…"/></>;
  if(catalog.error)return <>{heading}<Empty title="Буквы не загрузились" text={catalog.error}><Button onClick={catalog.reload}>Попробовать ещё</Button></Empty></>;
  if(!catalog.data?.length)return <>{heading}<Empty title="Буквы скоро появятся" text="Каталог пока пуст. Мы готовим учебные образцы."><Button onClick={catalog.reload}>Обновить каталог</Button></Empty></>;
  const first=catalog.data[0];
  return <>{heading}<section className={css('hero')}><div><h2>Начнём с буквы {first.code}?</h2><p>Открой образец, покажи жест в камеру и получи обратную связь.</p><Link className={css('button yellow')} to={`/practice/${encodeURIComponent(first.code)}`}>Начать тренировку<Icon name="arrow"/></Link></div><LetterScene/></section><section aria-labelledby="alphabet-heading"><div className={css('section-title')}><h2 id="alphabet-heading">Выбери свою букву</h2><span className={css('quiet-count')}>{catalog.data.length} статичных жеста</span></div><div className={css('alphabet')}>{catalog.data.map(letter=><Link key={letter.code} className={css('letter-card')} to={`/practice/${encodeURIComponent(letter.code)}`} aria-label={`Тренировать букву ${letter.code}`}><span className={css('letter')}>{letter.code}</span><span className={css('card-caption')}>Попробовать</span></Link>)}</div></section></>;
}
