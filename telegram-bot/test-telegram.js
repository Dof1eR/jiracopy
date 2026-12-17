// test-telegram.js (создайте в папке telegram-bot)
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  'https://tnkvlxhfxtqfcssztzlx.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRua3ZseGhmeHRxZmNzc3p0emx4Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NjE4MjcyNSwiZXhwIjoyMDkxNzU4NzI1fQ.AaaLDZtaM60YOtQSpGyiePzlqBqywneovyFT_XdrhSY' // Вставьте ваш ключ
)

async function testConnection() {
  // 1. Создаем тестовый код
  const testCode = 'test_' + Date.now()
  const userId = 'd3ce6663-a127-4197-9961-f9761dbe24d0' // Вставьте ваш user_id из Supabase
  
  console.log('1. Обновляем профиль с кодом:', testCode)
  
  const { data, error } = await supabase
    .from('profiles')
    .update({ telegram_connect_code: testCode })
    .eq('id', userId)
    .select()
  
  console.log('Результат:', data)
  console.log('Ошибка:', error)
  
  // 2. Ищем профиль по коду
  console.log('\n2. Ищем профиль по коду:', testCode)
  
  const { data: found, error: findError } = await supabase
    .from('profiles')
    .select('id, email, name')
    .eq('telegram_connect_code', testCode)
    .single()
  
  console.log('Найден:', found)
  console.log('Ошибка:', findError)
  
  // 3. Обновляем с telegram_id
  if (found) {
    console.log('\n3. Привязываем telegram_id')
    const { data: updated, error: updateError } = await supabase
      .from('profiles')
      .update({ 
        telegram_id: '123456789',
        telegram_chat_id: '987654321',
        telegram_connect_code: null
      })
      .eq('id', found.id)
      .select()
    
    console.log('Обновлено:', updated)
    console.log('Ошибка:', updateError)
  }
}

testConnection()