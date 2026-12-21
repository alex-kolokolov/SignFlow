import {test,expect,type Page,type APIRequestContext} from '@playwright/test';

const fixture='http://127.0.0.1:5181';
test.beforeEach(async({request})=>{expect((await request.post(`${fixture}/__test/reset`)).ok()).toBe(true);});
async function next(request:APIRequestContext,result:string){expect((await request.post(`${fixture}/__test/next?result=${result}`)).ok()).toBe(true);}
async function authenticate(page:Page,register=true,email='http-learner@example.test'){
  await page.goto(register?'/register':'/login');
  await page.getByLabel('Электронная почта',{exact:true}).fill(email);
  await page.getByLabel('Пароль',{exact:true}).fill('test-password');
  await page.getByRole('button',{name:register?'Создать аккаунт':'Войти',exact:true}).click();
  // Login can restore the protected page which requested authentication.
  await expect(page.getByRole('navigation',{name:'Основная навигация',exact:true})).toBeVisible();
}
async function practice(page:Page){
  await page.getByRole('link',{name:'Тренировать букву А',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Тренируем букву А',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Включить камеру',exact:true}).click();
  await expect(page.getByRole('button',{name:'Проверить жест',exact:true})).toBeEnabled();
}
async function check(page:Page){await page.getByRole('button',{name:'Проверить жест',exact:true}).click();}

test('production build uses HTTP sessions, JPEG examples and persisted private history',async({page,request,context},testInfo)=>{
  await authenticate(page);
  await expect(page.getByText('Демонстрационный режим — результаты имитируются',{exact:true})).toHaveCount(0);
  expect(await page.evaluate(()=>navigator.serviceWorker.getRegistrations().then(items=>items.length))).toBe(0);
  const cookie=(await context.cookies()).find(item=>item.name==='SIGNFLOW_TEST');
  expect(cookie?.httpOnly).toBe(true);
  await practice(page);
  const example=page.getByRole('img',{name:'Правильный дактильный жест буквы А',exact:true});
  await expect(example).toBeVisible();
  await expect.poll(()=>example.evaluate(img=>(img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  const posted=page.waitForRequest(req=>req.method()==='POST'&&req.url().endsWith('/api/attempts'));
  await check(page);
  expect((await posted).headers()['content-type']).toContain('multipart/form-data; boundary=');
  await expect(page.getByRole('heading',{name:'Верно!',exact:true})).toBeVisible();
  await page.getByRole('link',{name:'Посмотреть историю',exact:true}).click();
  await expect(page.getByTestId('total-attempts')).toHaveText('1');
  await page.reload();
  await expect(page.getByTestId('correct-attempts')).toHaveText('1');
  await page.getByRole('button',{name:'Обновить прогресс',exact:true}).click();
  await expect(page.getByTestId('total-attempts')).toHaveText('1');
  if(testInfo.project.name==='chrome'){
    await page.screenshot({path:testInfo.outputPath('desktop-progress.png'),fullPage:true});
    await page.setViewportSize({width:360,height:900});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
    await page.screenshot({path:testInfo.outputPath('mobile-progress.png'),fullPage:true});
    await page.setViewportSize({width:1280,height:720});
  }
  await page.getByRole('button',{name:'Выйти',exact:true}).click();
  await expect(page.getByRole('heading',{name:'С возвращением!',exact:true})).toBeVisible();
  await authenticate(page,false);
  await page.getByRole('link',{name:'Прогресс',exact:true}).click();
  await expect(page.getByTestId('total-attempts')).toHaveText('1');
  await page.getByRole('button',{name:'Выйти',exact:true}).click();
  await expect(page.getByRole('heading',{name:'С возвращением!',exact:true})).toBeVisible();
  await authenticate(page,true,'another-http-learner@example.test');
  await page.getByRole('link',{name:'Прогресс',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Всё начинается с одной буквы',exact:true})).toBeVisible();
  expect((await (await request.get(`${fixture}/__test/stats`)).json()).posts).toBe(1);
});

test('HTTP retry reasons are not graded; an incorrect result is saved once',async({page,request})=>{
  await authenticate(page);await practice(page);
  for(const reason of ['no_hand','multiple_hands','low_quality','uncertain']){
    await next(request,reason);await check(page);
    await expect(page.getByRole('heading',{name:'Попробуем ещё раз',exact:true})).toBeVisible();
    await expect(page.getByText('Эта проверка не записана в историю.',{exact:true})).toBeVisible();
  }
  await next(request,'incorrect');await check(page);
  await expect(page.getByText('Распознана буква Б.',{exact:true})).toBeVisible();
  await page.getByRole('link',{name:'Посмотреть историю',exact:true}).click();
  await expect(page.getByTestId('total-attempts')).toHaveText('1');
  await expect(page.getByTestId('correct-attempts')).toHaveText('0');
  await expect(page.getByText('Не совпало',{exact:true})).toHaveCount(1);
});

test('a lost response offers history; a later CSRF rejection recovers on the next user check',async({page,request})=>{
  await authenticate(page);await practice(page);
  await next(request,'broken-response');await check(page);
  await expect(page.getByRole('alert')).toContainText('Сервер мог записать попытку');
  expect((await (await request.get(`${fixture}/__test/stats`)).json()).posts).toBe(1);
  await page.getByRole('link',{name:'посмотри историю',exact:true}).click();
  await expect(page.getByTestId('total-attempts')).toHaveText('1');
  await page.getByRole('link',{name:'Буквы',exact:true}).click();await practice(page);
  await next(request,'csrf-expired');await check(page);
  await expect(page.getByRole('alert')).toContainText('со свежим токеном');
  expect((await (await request.get(`${fixture}/__test/stats`)).json()).posts).toBe(2);
  await next(request,'correct');await check(page);
  await expect(page.getByRole('heading',{name:'Верно!',exact:true})).toBeVisible();
  await page.getByRole('link',{name:'Посмотреть историю',exact:true}).click();
  await expect(page.getByTestId('total-attempts')).toHaveText('2');
  expect((await (await request.get(`${fixture}/__test/stats`)).json()).posts).toBe(3);
});
