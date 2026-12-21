import {BrowserRouter,Route,Routes,Navigate} from 'react-router-dom';

import {SessionProvider,RequireSession,Home} from './auth/session';
import AuthPage from './auth/AuthPage';
import LettersPage from './pages/LettersPage';
import PracticePage from './practice/PracticePage';
import ProgressPage from './pages/ProgressPage';
import DemoPanel from './DemoPanel';

export default function App(){
  return <BrowserRouter>
    {import.meta.env.DEV&&import.meta.env.VITE_API_MOCKING==='true'&&<DemoPanel/>}
    <SessionProvider>
      <Routes>
        <Route element={<RequireSession/>}>
          <Route path="/letters" element={<LettersPage/>}/>
          <Route path="/practice/:code" element={<PracticePage/>}/>
          <Route path="/progress" element={<ProgressPage/>}/>
        </Route>
        <Route path="/login" element={<AuthPage key="login"/>}/>
        <Route path="/register" element={<AuthPage key="register" register/>}/>
        <Route path="/" element={<Home/>}/>
        <Route path="*" element={<Navigate to="/" replace/>}/>
      </Routes>
    </SessionProvider>
  </BrowserRouter>;
}
