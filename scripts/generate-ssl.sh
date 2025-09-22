DOMAIN=${1:-jazyl.tech}

echo "🔐 Generating SSL certificates for $DOMAIN..."

# Create SSL directory
mkdir -p nginx/ssl

# Generate private key
openssl genrsa -out nginx/ssl/$DOMAIN.key 2048

# Generate certificate signing request
openssl req -new -key nginx/ssl/$DOMAIN.key \
  -out nginx/ssl/$DOMAIN.csr \
  -subj "/C=KZ/ST=Almaty/L=Almaty/O=Jazyl/OU=Development/CN=*.$DOMAIN"

# Generate self-signed certificate
openssl x509 -req -days 365 \
  -in nginx/ssl/$DOMAIN.csr \
  -signkey nginx/ssl/$DOMAIN.key \
  -out nginx/ssl/$DOMAIN.crt

echo "✅ SSL certificates generated!"
echo "Certificate: nginx/ssl/$DOMAIN.crt"
echo "Private Key: nginx/ssl/$DOMAIN.key"