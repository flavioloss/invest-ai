const getApiUrl = () => {
  return process.env.NEXT_PUBLIC_API_URL || 'https://api.meuroboinvestidor.com.br';
};

export default getApiUrl;
