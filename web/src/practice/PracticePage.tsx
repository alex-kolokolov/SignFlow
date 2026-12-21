import {Link,useParams} from 'react-router-dom';
import {api} from '../api/client';
import {isLetterCode} from '../api/types';
import {useResource} from '../hooks/useResource';
import {Button,Empty,Spinner,css} from '../ui';
import Example from './Example';
import Trainer from './Trainer';

export default function PracticePage(){
  const {code}=useParams();const catalog=useResource(api.letters);
  if(catalog.loading)return <Spinner label="Открываем упражнение…"/>;
  if(catalog.error)return <Empty title="Упражнение не загрузилось" text={catalog.error}><Button onClick={catalog.reload}>Попробовать ещё</Button></Empty>;
  if(!isLetterCode(code)||!catalog.data?.some(letter=>letter.code===code))return <Empty title="Буква не найдена" text="Выберите доступную букву из каталога."><Link className={css('button')} to="/letters">Открыть каталог</Link></Empty>;
  return <><div className={css('breadcrumbs')}><Link to="/letters">Буквы</Link><span aria-hidden="true">/</span><span>{code}</span></div><div className={css('practice-heading')}><div><div className={css('eyebrow')}>Практика с камерой</div><h1>Тренируем букву {code}</h1></div><span className={css('static-badge')}>Статичный жест</span></div><div className={css('practice-grid')}><div><Trainer key={code} code={code}/></div><Example key={code} code={code}/></div><div className={css('step-row')}><div className={css('step')}><span className={css('step-number')}>1</span>Посмотри образец</div><div className={css('step')}><span className={css('step-number')}>2</span>Покажи букву</div><div className={css('step')}><span className={css('step-number')}>3</span>Проверь жест</div></div></>;
}
