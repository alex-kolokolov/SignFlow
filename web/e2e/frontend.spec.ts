import {test,expect,type Page} from '@playwright/test';

async function signIn(page:Page,register=false,email='learner@example.test'){
  await page.goto(register?'/register':'/login');
  await page.getByLabel('Электронная почта',{exact:true}).fill(email);
  await page.getByLabel('Пароль',{exact:true}).fill('practice-only');
  await page.getByRole('button',{name:register?'Создать аккаунт':'Войти',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Выбери свою букву',exact:true})).toBeVisible();
}
async function openCamera(page:Page){
  await page.getByRole('button',{name:'Включить камеру',exact:true}).click();
  await expect(page.getByRole('button',{name:'Проверить жест',exact:true})).toBeEnabled();
}
async function demoControls(page:Page){await page.getByText('Демонстрационный режим — результаты имитируются',{exact:true}).click();}
async function practice(page:Page){await page.getByRole('link',{name:'Тренировать букву А',exact:true}).click();await expect(page.getByRole('heading',{name:'Тренируем букву А',exact:true})).toBeVisible();}

test('registration, access control and logout',async({page})=>{
  await page.goto('/practice/%D0%90');await expect(page.getByRole('heading',{name:'С возвращением!',exact:true})).toBeVisible();
  await page.getByLabel('Электронная почта',{exact:true}).fill('previous@example.test');
  await page.getByRole('link',{name:'Создать аккаунт',exact:true}).click();
  const registration=page.getByRole('form',{name:'Регистрация'});
  await expect(registration.getByLabel('Электронная почта',{exact:true})).toHaveValue('');
  await page.getByLabel('Электронная почта',{exact:true}).fill('new@example.test');await page.getByLabel('Пароль',{exact:true}).fill('eightletters');
  await page.getByRole('button',{name:'Показать пароль',exact:true}).click();await expect(page.getByLabel('Пароль',{exact:true})).toHaveAttribute('type','text');
  await page.getByRole('button',{name:'Создать аккаунт',exact:true}).click();await expect(page.getByRole('heading',{name:'Тренируем букву А',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Выйти',exact:true}).click();await expect(page.getByRole('heading',{name:'С возвращением!',exact:true})).toBeVisible();
});

test('one JPEG per check, all retry reasons and server history',async({page})=>{
  await signIn(page);await expect(page.getByRole('link',{name:/Тренировать букву/})).toHaveCount(24);await demoControls(page);await practice(page);await openCamera(page);
  let requests=0;page.on('request',request=>{if(request.method()==='POST'&&request.url().endsWith('/api/attempts'))requests++;});
  await page.getByRole('button',{name:'Проверить жест',exact:true}).click();await expect(page.getByRole('heading',{name:'Верно!',exact:true})).toBeVisible();expect(requests).toBe(1);
  await page.getByRole('combobox',{name:'Следующий результат',exact:true}).selectOption('incorrect');await page.getByRole('button',{name:'Проверить жест',exact:true}).click();await expect(page.getByRole('heading',{name:'Пока не совпало',exact:true})).toBeVisible();
  for(const reason of ['no_hand','multiple_hands','low_quality','uncertain']){await page.getByRole('combobox',{name:'Следующий результат',exact:true}).selectOption(reason);await page.getByRole('button',{name:'Проверить жест',exact:true}).click();await expect(page.getByRole('heading',{name:'Попробуем ещё раз',exact:true})).toBeVisible();await expect(page.getByText('Эта проверка не записана в историю.',{exact:true})).toBeVisible();}
  expect(requests).toBe(6);await page.getByRole('link',{name:'Прогресс',exact:true}).click();await expect(page.getByTestId('total-attempts')).toHaveText('2');await expect(page.getByTestId('correct-attempts')).toHaveText('1');await expect(page.getByRole('link',{name:/Буква .*: .* верно из/})).toHaveCount(24);
});

test('camera denial is actionable and no check is sent',async({page})=>{
  await page.addInitScript(()=>{Object.defineProperty(navigator.mediaDevices,'getUserMedia',{configurable:true,value:async()=>{throw new DOMException('denied','NotAllowedError');}});});
  await signIn(page);await practice(page);await page.getByRole('button',{name:'Включить камеру',exact:true}).click();await expect(page.getByRole('alert')).toContainText('Разрешите доступ');await expect(page.getByRole('button',{name:'Проверить жест',exact:true})).toBeDisabled();
});

test('example failure does not block a check; ML failure is not an incorrect gesture',async({page})=>{
  await signIn(page);await demoControls(page);await page.getByRole('combobox',{name:'Сценарий API',exact:true}).selectOption('example-error');await practice(page);await expect(page.getByRole('alert')).toContainText('Образец временно недоступен');await openCamera(page);await page.getByRole('button',{name:'Проверить жест',exact:true}).click();await expect(page.getByRole('heading',{name:'Верно!',exact:true})).toBeVisible();
  await page.getByRole('combobox',{name:'Сценарий API',exact:true}).selectOption('ml-error');await openCamera(page);await page.getByRole('button',{name:'Проверить жест',exact:true}).click();await expect(page.getByRole('alert')).toContainText('Проверка временно недоступна');await expect(page.getByRole('heading',{name:'Пока не совпало',exact:true})).toHaveCount(0);
  await page.getByRole('combobox',{name:'Сценарий API',exact:true}).selectOption('rate-limit');await openCamera(page);await page.getByRole('button',{name:'Проверить жест',exact:true}).click();await expect(page.getByRole('alert')).toContainText('Слишком много проверок');
});

test('expired session stops active camera and requires login',async({page})=>{
  await signIn(page);await demoControls(page);await practice(page);await openCamera(page);
  await page.evaluate(()=>{const video=document.querySelector('video')!;(window as Window&{tracked?:MediaStreamTrack}).tracked=(video.srcObject as MediaStream).getTracks()[0];});
  await page.getByRole('combobox',{name:'Сценарий API',exact:true}).selectOption('session-expired');await expect(page.getByRole('heading',{name:'С возвращением!',exact:true})).toBeVisible();await expect.poll(()=>page.evaluate(()=>(window as Window&{tracked?:MediaStreamTrack}).tracked?.readyState)).toBe('ended');
});

test('private progress is cleared on account change',async({page})=>{
  await signIn(page,false,'first@example.test');await practice(page);await openCamera(page);await page.getByRole('button',{name:'Проверить жест',exact:true}).click();await expect(page.getByRole('heading',{name:'Верно!',exact:true})).toBeVisible();await page.getByRole('button',{name:'Выйти',exact:true}).click();
  await page.getByLabel('Электронная почта',{exact:true}).fill('second@example.test');await page.getByLabel('Пароль',{exact:true}).fill('practice-only');await page.getByRole('button',{name:'Войти',exact:true}).click();await page.getByRole('link',{name:'Прогресс',exact:true}).click();await expect(page.getByRole('heading',{name:'Всё начинается с одной буквы',exact:true})).toBeVisible();
});

test('mobile pages do not overflow and catalog errors have a retry action',async({page})=>{
  await page.setViewportSize({width:360,height:900});await signIn(page);await demoControls(page);await page.getByRole('combobox',{name:'Сценарий API',exact:true}).selectOption('catalog-error');await expect(page.getByRole('heading',{name:'Буквы не загрузились',exact:true})).toBeVisible();
  await page.getByRole('combobox',{name:'Сценарий API',exact:true}).selectOption('none');await expect(page.getByRole('heading',{name:'Выбери свою букву',exact:true})).toBeVisible();
  for(const width of [360,768,1440]){
    await page.setViewportSize({width,height:900});
    for(const [path,title] of [['/letters','Каждая буква — новый навык.'],['/practice/%D0%90','Тренируем букву А'],['/progress','Твой прогресс']]){
      await page.evaluate(path=>{history.pushState({},'',path);window.dispatchEvent(new PopStateEvent('popstate'));},path);
      await expect(page.getByRole('heading',{level:1,name:title,exact:true})).toBeVisible();
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    }
  }
  await page.setViewportSize({width:360,height:900});
  await page.getByRole('button',{name:'Выйти',exact:true}).click();
  await expect(page.getByRole('heading',{level:1,name:'С возвращением!',exact:true})).toBeVisible();
});
