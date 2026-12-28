'use strict'
const translations = {
  'Remove location tags from MOV and MP4': 'Убрать геометки MOV и MP4',
  'Checking location tags…': 'Проверяем геометки…',
  'Could not check location tags. Nothing was sent. Try selecting the video from Files.':
    'Не удалось проверить геометки. Файлы не отправлены. Попробуй выбрать ролик через «Файлы».',
  'Waiting for the selected file…': 'Ждём выбранный файл…',
  'Preparing a video can take a while. Wait for the file name and size.':
    'Подготовка видео может занять время. Дождись имени файла и его размера.',
  'The video is empty. Save it to Files and select it again.':
    'Видео пустое. Сохрани ролик в «Файлы» и выбери его заново.',
  'Video ready. Select Add to board to upload.':
    'Видео выбрано. Для отправки нажми «Добавить на доску».',
  'The browser could not read this file. Select it from Files and try again.':
    'Браузер не смог прочитать файл. Выбери его заново через «Файлы».',
  'Check the card details': 'Проверь данные карточки',
  'Choose at least two photos or videos': 'Выбери минимум два фото или видео',
  'Enter an HTTP or HTTPS link': 'Нужна ссылка HTTP или HTTPS',
  'Add text, a link or a file': 'Добавь текст, ссылку или файл',
  Note: 'Заметка',
  'Photo album': 'Фотоальбом',
  'The file has changed': 'Файл изменился',
  'Saved devices are unavailable. Sign in again.':
    'Список устройств недоступен. Потребуется повторный вход.',
  'Skipped card': 'Пропущена запись',
  'Refresh the photo list': 'Обнови список фотографий',
  'This card has already been deleted': 'Карточка уже удалена',
  'This card is being updated': 'Карточка уже изменяется',
  'Refresh this card': 'Обнови карточку',
  'Local network only': 'Только домашняя сеть',
  'Request rejected': 'Запрос отклонён',
  'Wait one minute before trying again': 'Подожди минуту перед следующей попыткой',
  'Incorrect code': 'Неверный код',
  'Enter the code shown on the host computer': 'Введи код с компьютера',
  'Other uploads are in progress. Try again shortly.': 'Загружаются другие файлы',
  'Attachment not found': 'Нет вложения',
  'Not found': 'Не найдено',
  'Check available disk space and folder permissions': 'Проверь место на диске и доступ к папкам',
  'No local IPv4 address found. Check your connection to the router.':
    'Нет локального IPv4. Проверь подключение к роутеру.',
  'Could not identify a single Ethernet address': 'Не найден единственный адрес Ethernet',
  'Select the number for your home Ethernet or Wi-Fi connection. Avoid VPN adapters.':
    'Выбери номер домашнего Ethernet или Wi-Fi (не VPN)',
  'Invalid network selection': 'Нет такой сети',
  'Port 8787 is in use. Close the other instance first.':
    'Порт 8787 уже занят. Закрой предыдущий запуск.',
  'Local board': 'Домашняя доска',
  Address: 'Адрес',
  Code: 'Код',
  'Use only on a trusted network. HTTP traffic is unencrypted.':
    'Только для доверенной сети. HTTP без шифрования.',
  'Press Ctrl+C or close this window to stop.': 'Остановить — Ctrl+C или закрыть это окно.',
  'Open the address in your browser.': 'Открой адрес вручную.',
  'Code required': 'Нужен код',
  'Other devices will need to sign in again. Continue?':
    'На других устройствах придётся снова ввести код. Продолжить?',
  'Devices signed out': 'Устройства отключены',
  'Preview unavailable. Download the original.': 'Нет превью. Скачай оригинал.',
  Download: 'Скачать',
  'Open link': 'Открыть ссылку',
  '↓ Photo': '↓ Фото',
  '↓ Video': '↓ Видео',
  File: 'Файл',
  'Album ·': 'Альбом ·',
  Link: 'Ссылка',
  'Open card': 'Открыть карточку',
  Slide: 'Кадр',
  'Remove video': 'Убрать видео',
  'Remove photo': 'Убрать фото',
  'Delete album': 'Удалить альбом',
  'Delete card': 'Удалить карточку',
  'Download ↓': 'Скачать ↓',
  'Exit full screen': 'Вернуть в окно',
  'Full screen': 'На весь экран',
  'Local network  ·': 'Домашняя сеть  ·',
  'Connection lost': 'Нет связи с компьютером',
  'Grid view': 'Показать сеткой',
  'List view': 'Показать списком',
  'New album': 'Новый альбом',
  'New card': 'Новая карточка',
  'Edit card': 'Изменить карточку',
  'Enter a title': 'Введите название',
  'This card has changed. Refresh the board and reopen it.':
    'Карточка изменилась. Обновите доску и откройте карточку заново.',
  Save: 'Сохранить',
  'Choose photos and videos': 'Выбрать фото и видео',
  'Photos, videos and files': 'Фото, видео и файлы',
  'Create album': 'Создать альбом',
  'Add to board': 'Добавить на доску',
  'Choose at least two supported photos or videos':
    'Выбери минимум два фото или видео в поддерживаемом формате',
  'Open “Create album” to save photos from the board':
    'Открой «Создать альбом», чтобы сохранить снимки с доски',
  'Add text, a link or files': 'Добавь текст, ссылку или файлы',
  'Uploading ·': 'Загрузка ·',
  'Upload failed. Check your connection.': 'Ошибка передачи. Проверь подключение.',
  'Add selected ·': 'Добавить выбранные ·',
  'All files are already selected': 'Все файлы уже выбраны',
  'Add selected': 'Добавить выбранные',
  'Remove attachment?': 'Убрать вложение?',
  'Delete the entire album?': 'Удалить весь альбом?',
  'Delete card?': 'Удалить карточку?',
  '” will disappear from the board on all devices. The files will stay in the Trash folder on the host computer.':
    '» исчезнет с доски на всех устройствах. Данные останутся в папке Trash на компьютере.',
  'Catdrop · Local board': 'Catdrop · Домашняя доска',
  Search: 'Поиск',
  'Connect a device': 'Подключить устройство',
  'Sign out': 'Выйти',
  Add: 'Добавить',
  Filters: 'Фильтры',
  All: 'Все',
  Media: 'Медиа',
  Files: 'Файлы',
  Links: 'Ссылки',
  Notes: 'Заметки',
  'Search titles, descriptions or files': 'Поиск по названию, описанию или файлу',
  'Search board': 'Поиск по доске',
  'Albums only': 'Только альбомы',
  '＋ Create album': '＋ Создать альбом',
  Cards: 'Карточки',
  'Your board is empty': 'Доска пока пуста',
  'Drop files here or create a card': 'Перетащи сюда файлы или создай',
  'with a note or link': 'карточку с заметкой и ссылкой',
  'Choose files': 'Выбрать файлы',
  'No results': 'Ничего не найдено',
  'Show all': 'Показать всё',
  'Connecting…': 'Подключение…',
  'Refresh board': 'Обновить ленту',
  'Drop to add files': 'Отпусти, чтобы добавить файлы',
  'Sign in to Catdrop': 'Вход в Catdrop',
  'Enter the six-digit code shown on the host computer': 'Введи шестизначный код с компьютера',
  'Open board': 'Открыть доску',
  'This browser stays signed in for 90 days or until you sign out.':
    'Этот браузер запомнится на 90 дней или до выхода.',
  Close: 'Закрыть',
  'Connect to the same network and scan the QR code with your phone.':
    'Подключись к домашнему Wi-Fi и наведи камеру телефона на QR-код',
  'Board address': 'Адрес доски',
  'Sign-in code': 'Код для входа',
  'Forget connected devices': 'Забыть подключённые устройства',
  Title: 'Название',
  Optional: 'Можно оставить пустым',
  Description: 'Описание',
  'Note or project description': 'Заметка или описание проекта',
  'Choose from board': 'Выбрать с доски',
  Gallery: 'Галерея',
  'Previous slide': 'Предыдущий кадр',
  'Next slide': 'Следующий кадр',
  'Photos and videos on the board': 'Фото и видео с доски',
  'Originals will stay in their existing cards.': 'Оригиналы останутся в прежних карточках.',
  Cancel: 'Отмена',
  'Move to trash': 'В корзину',
  Previous: 'Назад',
  Next: 'Вперёд',
  B: 'Б',
  KiB: 'КБ',
  MiB: 'МБ',
  GiB: 'ГБ',
  TiB: 'ТБ',
  Language: 'Язык',
  'The first photo or video becomes the cover.': 'Первое фото или видео станет обложкой.',
  'Card exceeds upload limits': 'Карточка превышает лимит загрузки',
}

let language = 'en'
try {
  if (localStorage.getItem('catdrop:language') === 'ru') language = 'ru'
} catch {}
function t(value) {
  if (language === 'en' || typeof value !== 'string') return value
  const key = value.trim()
  return Object.hasOwn(translations, key) ? value.replace(key, translations[key]) : value
}
function limitLabel() {
  const { maxFiles, maxGiB } = limits
  return language === 'ru'
    ? `На карточку до ${maxFiles} файлов и ${maxGiB} ГиБ.`
    : `Up to ${maxFiles} files and ${maxGiB} GiB per card.`
}

// Only translate the original HTML. User content is never translated or replaced.
let languageReady = false
function setupLanguage() {
  if (languageReady) return
  languageReady = true
  const update = []
  const nodes = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT)
  while (nodes.nextNode()) {
    const node = nodes.currentNode,
      source = node.nodeValue
    if (Object.hasOwn(translations, source.trim()))
      update.push(() => {
        node.nodeValue = t(source)
      })
  }
  for (const element of document.querySelectorAll('[title],[placeholder],[aria-label],[alt]')) {
    for (const key of ['title', 'placeholder', 'aria-label', 'alt']) {
      const source = element.getAttribute(key)
      if (source && Object.hasOwn(translations, source))
        update.push(() => element.setAttribute(key, t(source)))
    }
  }
  const selectors = document.querySelectorAll('select.language')
  function apply() {
    document.documentElement.lang = language
    for (const fn of update) fn()
    for (const select of selectors) select.value = language
    layout($('feed').classList.contains('list'))
    if (limits) $('limitInfo').textContent = limitLabel()
  }
  for (const select of selectors)
    select.onchange = () => {
      language = select.value === 'ru' ? 'ru' : 'en'
      try {
        localStorage.setItem('catdrop:language', language)
      } catch {}
      apply()
      $('why').textContent = ''
      if (!$('board').hidden) {
        draw()
        reload()
      }
    }
  apply()
}
