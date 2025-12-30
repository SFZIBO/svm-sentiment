from flask import Flask, render_template, request, jsonify
import joblib
import re
from Sastrawi.Stemmer.StemmerFactory import StemmerFactory
from nltk.corpus import stopwords
import nltk
import numpy as np
import os

# Inisialisasi Flask app
app = Flask(__name__)

# Download resource NLTK
nltk.download('stopwords')
id_stopwords = set(stopwords.words('indonesian'))

# Tambahkan stopwords khusus skincare
custom_stopwords = {'produk', 'skincare', 'wajah', 'kulit', 'pake', 'pakai', 'banget', 'jadi', 'yg', 'ini', 'itu'}
id_stopwords.update(custom_stopwords)

# Load model dan vectorizer dari folder model/
print("🔄 Memuat model dan vectorizer...")
try:
    # Sesuaikan path sesuai struktur folder
    model_path = os.path.join('model', 'skincare_sentiment_svm.pkl')
    vectorizer_path = os.path.join('model', 'vectorizer.pkl')
    
    model = joblib.load(model_path)
    vectorizer = joblib.load(vectorizer_path)
    print("✅ Model dan vectorizer berhasil dimuat!")
except FileNotFoundError as e:
    print(f"❌ Error: File tidak ditemukan - {e}")
    print("Pastikan struktur folder sesuai:")
    print("sentiment_app/")
    print("├── app.py")
    print("├── model/")
    print("│   ├── skincare_sentiment_svm.pkl")
    print("│   └── vectorizer.pkl")
    print("└── templates/")
    raise
except Exception as e:
    print(f"❌ Error tidak terduga: {e}")
    raise

# Inisialisasi stemmer Sastrawi
factory = StemmerFactory()
stemmer = factory.create_stemmer()

# 🔧 DEFINISI FUNGSI PREPROCESSING
def preprocess_text(text):
    """Preprocessing teks Bahasa Indonesia yang sama dengan saat training"""
    if not isinstance(text, str) or text.strip() == "":
        return ""
    
    # Case folding
    text = text.lower()
    
    # Cleaning karakter non-alfabet
    text = re.sub(r'[^a-z\s]', ' ', text)
    
    # Tokenizing
    tokens = text.split()
    
    # Stopword removal
    tokens = [word for word in tokens if word not in id_stopwords and len(word) > 2]
    
    # Stemming
    tokens = [stemmer.stem(word) for word in tokens]
    
    return ' '.join(tokens)

@app.route('/')
def home():
    return render_template('index.html')

@app.route('/predict', methods=['POST'])
def predict():
    try:
        data = request.get_json()
        review = data['review']
        
        # Preprocessing input
        clean_text = preprocess_text(review)
        
        # Transform ke TF-IDF
        features = vectorizer.transform([clean_text])
        
        # Prediksi
        prediction = model.predict(features)[0]
        
        # 💡 PERBAIKAN UTAMA: Handling predict_proba
        # Cek apakah model memiliki method predict_proba
        if hasattr(model, "predict_proba"):
            probability = model.predict_proba(features)[0]
            confidence = probability[1] if prediction == 1 else probability[0]
        else:
            # Alternatif: Gunakan decision_function untuk confidence score
            decision = model.decision_function(features)
            # Convert distance to hyperplane to probability-like score
            confidence = 1 / (1 + np.exp(-decision[0]))
            # Normalisasi ke range 0-1
            confidence = confidence if prediction == 1 else 1 - confidence
        
        # Format hasil
        sentiment = "Positif" if prediction == 1 else "Negatif"
        confidence_pct = round(float(confidence) * 100, 2)
        
        # Highlight kata kunci
        positive_keywords = ["bagus", "mantap", "puas", "membantu", "cepat", "mudah", "nyaman", "stabil", 
                            "keren", "menarik", "recommended", "berkualitas", "efektif", "efisien", 
                            "memuaskan", "responsif", "lancar", "praktis", "berguna", "worth it"]
        
        negative_keywords = ["buruk", "lambat", "error", "kecewa", "susah", "ribet", "bermasalah", "crash", 
                            "lag", "gagal", "tidak berfungsi", "membingungkan", "menyebalkan", "mahal", 
                            "tidak stabil", "loading lama", "bug", "membuang waktu", "performa turun", "jelek"]
        
        # Deteksi kata kunci di teks asli (bukan teks bersih)
        found_pos = [word for word in positive_keywords if word in review.lower()]
        found_neg = [word for word in negative_keywords if word in review.lower()]
        
        return jsonify({
            'sentiment': sentiment,
            'confidence': confidence_pct,
            'highlight_pos': found_pos[:3],  # Max 3 kata
            'highlight_neg': found_neg[:3],
            'original_text': review,
            'clean_text': clean_text
        })
    
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/results')
def results():
    """Halaman dashboard hasil analisis"""
    return render_template('results.html')

if __name__ == '__main__':
    # Jalankan dengan host='0.0.0.0' untuk akses dari luar container
    app.run(host='0.0.0.0', port=5000, debug=True)