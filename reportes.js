// =================================================================
// 1. CONFIGURACIÓN E INICIALIZACIÓN DE FIREBASE
// =================================================================

// *** ¡IMPORTANTE! Pega tu propio objeto firebaseConfig aquí ***
const firebaseConfig = {
    apiKey: "AIzaSyC_0oNCst3ee3EHhG6LPuYptFYJhkzHDvs",
    authDomain: "controlcedenar.firebaseapp.com",
    projectId: "controlcedenar",
    storageBucket: "controlcedenar.firebasestorage.app",
    messagingSenderId: "509879994173",
    appId: "1:509879994173:web:f4a6a3ad1c043204dca754"
};

// Inicializa Firebase y Firestore
const app = firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

// =================================================================
// 2. FUNCIONES DE LECTURA Y CARGA DE DATOS
// =================================================================

/**
 * Función principal para cargar todos los reportes.
 */
function cargarReportes() {
    mostrarMensaje('Cargando datos, por favor espera...', 'cargando');
    cargarReporteDiario();
    cargarReporteMensual();
}

/**
 * Lee los datos de la colección EstimacionesDiarias y los muestra en la tabla.
 */
async function cargarReporteDiario() {
    try {
        const snapshot = await db.collection('EstimacionesDiarias')
            .orderBy('fecha_registro', 'desc') // Ordenar por fecha más reciente
            .limit(100) // Limitar a 100 registros para no sobrecargar
            .get();

        const tablaBody = document.querySelector('#tabla-diaria tbody');
        tablaBody.innerHTML = ''; // Limpiar datos anteriores

        snapshot.forEach(doc => {
            const data = doc.data();
            const fila = tablaBody.insertRow();
            
            // Formatear la fecha
            const fecha = data.fecha_registro ? data.fecha_registro.toDate().toLocaleString() : 'N/A';

            fila.insertCell().textContent = fecha;
            fila.insertCell().textContent = data.lectura_actual;
            fila.insertCell().textContent = data.consumo_total_kwh;
            
            // Aplicar color al excedente (Feedback visual)
            const excedenteCell = fila.insertCell();
            excedenteCell.textContent = data.excedente_kwh;
            if (data.excedente_kwh > 0) {
                excedenteCell.classList.add('alerta-alta'); 
            } else {
                excedenteCell.classList.add('ok-bajo'); 
            }
        });

        mostrarMensaje('✅ Datos de reportes diarios cargados.', 'exito');

    } catch (error) {
        console.error("Error al cargar reportes diarios:", error);
        mostrarMensaje('❌ Error al cargar datos diarios.', 'error');
    }
}

/**
 * Lee los datos de la colección FacturasMensuales y los muestra en la tabla.
 */
/**
 * Lee los datos de la colección FacturasMensuales y los muestra en la tabla.
 */
async function cargarReporteMensual() {
    try {
        const snapshot = await db.collection('FacturasMensuales')
            .orderBy('fecha_registro', 'desc')
            .get();

        const tablaBody = document.querySelector('#tabla-mensual tbody');
        tablaBody.innerHTML = '';

        snapshot.forEach(doc => {
            const data = doc.data();
            const fila = tablaBody.insertRow();
            
            const fecha = data.fecha_registro ? data.fecha_registro.toDate().toLocaleDateString() : 'N/A';
            const costoFormateado = formatoMoneda(data.costo_energia_estimado);

            // Columna Nombre Factura
            fila.insertCell().textContent = data.nombre;
            // Columna Fecha Guardado
            fila.insertCell().textContent = fecha;
            
            // NUEVAS CELDAS: Lectura Anterior y Actual
            fila.insertCell().textContent = data.lectura_anterior;
            fila.insertCell().textContent = data.lectura_actual;
            
            // Columna Consumo
            fila.insertCell().textContent = data.consumo_total_kwh;
            
            // Columna Costo Estimado
            const costoCell = fila.insertCell();
            costoCell.textContent = '$' + costoFormateado;
        });
        
        mostrarMensaje('✅ Datos de reportes mensuales cargados.', 'exito');

    } catch (error) {
        console.error("Error al cargar reportes mensuales:", error);
        mostrarMensaje('❌ Error al cargar datos mensuales.', 'error');
    }
}

// =================================================================
// 3. FUNCIONES DE UTILIDAD
// =================================================================

/**
 * Función de utilidad para formatear un número a formato de moneda colombiana.
 */
function formatoMoneda(numero) {
    return numero.toLocaleString('es-CO', { 
        minimumFractionDigits: 2, 
        maximumFractionDigits: 2 
    });
}

/**
 * Muestra mensajes de estado al usuario.
 */
function mostrarMensaje(texto, tipo) {
    const elemento = document.getElementById('mensaje-reporte');
    elemento.textContent = texto;
    
    // Quita las clases anteriores y añade la clase del tipo de mensaje
    elemento.classList.remove('exito', 'error', 'cargando');
    elemento.classList.add(tipo);
}

// Iniciar la carga de datos al cargar la página
window.onload = cargarReportes;