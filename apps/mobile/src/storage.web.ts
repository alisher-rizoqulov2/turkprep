// FAQAT ishlab chiqishda ekranlarni brauzerda ko'rish uchun. localStorage shifrlanmagan;
// ilova web sifatida chiqarilmaydi (o'quvchilar uchun web platforma yo'q).
export const getItemAsync = async (key: string) => localStorage.getItem(key);
export const setItemAsync = async (key: string, value: string) => localStorage.setItem(key, value);
export const deleteItemAsync = async (key: string) => localStorage.removeItem(key);
