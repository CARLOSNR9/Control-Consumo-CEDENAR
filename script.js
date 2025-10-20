// =================================================================
// 1. CONFIGURACIÓN E INICIALIZACIÓN DE FIREBASE (USANDO SINTAXIS COMPAT)
// =================================================================

// *** ¡IMPORTANTE! Este objeto contiene las claves que proporcionaste. ***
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
// 2. CONSTANTES Y VARIABLES DE CÁLCULO
// =================================================================

// Ahora es una variable que se carga y actualiza desde Firebase.
let LECTURA_ANTERIOR_BASE = 40631; 

const COSTO_KWH = 970.42;       
const PORCENTAJE_SUBSIDIO = 0.4241; 
const LIMITE_SUBSIDIO_KWH = 130;  

// Variables globales para almacenar el último cálculo (necesarias para el guardado)
let ultimoConsumoEstimado = 0;
let ultimoValorTotalAPagar = 0;
let ultimaLecturaActual = 0;
let ultimoKwhNoSubsidiados = 0;
let ultimoValorSubsidio = 0;

// Función que se ejecuta al cargar la página
window.onload = function() {
    cargarLecturaAnteriorBase();
};

/**
 * Carga la Lectura Anterior Base desde un documento de configuración en Firebase 
 * y actualiza la interfaz.
 */
async function cargarLecturaAnteriorBase() {
    try {
        const doc = await db.collection('Configuracion').doc('LecturaBase').get();
        if (doc.exists && doc.data().valor) {
            LECTURA_ANTERIOR_BASE = doc.data().valor;
        } else {
            // Si no existe, lo creamos con el valor por defecto (el de la factura inicial)
            await db.collection('Configuracion').doc('LecturaBase').set({ valor: LECTURA_ANTERIOR_BASE });
        }
        // Actualiza el texto en la interfaz (index.html)
        document.getElementById('lectura-anterior').textContent = LECTURA_ANTERIOR_BASE;
        
    } catch (error) {
        console.error("Error al cargar la Lectura Anterior Base:", error);
    }
}


// =================================================================
// 3. FUNCIONES DE CÁLCULO
// =================================================================

/**
 * Función principal para calcular el consumo y el valor a pagar.
 */
function calcularConsumo() {
    const lecturaActual = parseFloat(document.getElementById('lecturaActual').value);

    // Usa LECTURA_ANTERIOR_BASE
    if (isNaN(lecturaActual) || lecturaActual <= LECTURA_ANTERIOR_BASE) { 
        alert(`Por favor, ingresa una lectura válida y mayor a la anterior (${LECTURA_ANTERIOR_BASE}).`);
        actualizarResultados(0, 0, 0, 0, 0);
        return;
    }

    // Usa LECTURA_ANTERIOR_BASE
    const consumoEstimado = lecturaActual - LECTURA_ANTERIOR_BASE; 

    let kwhSubsidiados = 0;
    let kwhNoSubsidiados = 0;

    if (consumoEstimado > LIMITE_SUBSIDIO_KWH) {
        kwhSubsidiados = LIMITE_SUBSIDIO_KWH;
        kwhNoSubsidiados = consumoEstimado - LIMITE_SUBSIDIO_KWH;
    } else {
        kwhSubsidiados = consumoEstimado;
        kwhNoSubsidiados = 0;
    }
    
    const costoSubsidiado = kwhSubsidiados * COSTO_KWH * (1 - PORCENTAJE_SUBSIDIO);
    const costoNoSubsidiado = kwhNoSubsidiados * COSTO_KWH;
    
    const valorEnergiaNeta = costoSubsidiado + costoNoSubsidiado;

    const valorSubsidioTotal = kwhSubsidiados * COSTO_KWH * PORCENTAJE_SUBSIDIO;
    const costoBrutoEnergia = consumoEstimado * COSTO_KWH;

    const valorTotalAPagar = valorEnergiaNeta; 

    // Almacenar el cálculo actual en las variables globales para el guardado
    ultimoConsumoEstimado = consumoEstimado;
    ultimoValorTotalAPagar = valorTotalAPagar;
    ultimaLecturaActual = lecturaActual;
    ultimoKwhNoSubsidiados = kwhNoSubsidiados;
    ultimoValorSubsidio = valorSubsidioTotal;

    aplicarFeedback(kwhNoSubsidiados);

    actualizarResultados(
        consumoEstimado, 
        kwhNoSubsidiados, 
        costoBrutoEnergia, 
        valorSubsidioTotal, 
        valorTotalAPagar
    );
}

/**
 * Aplica clases CSS para dar feedback visual basado en el excedente.
 */
function aplicarFeedback(excedente) {
    const excedenteElement = document.getElementById('excedente-kwh');

    excedenteElement.classList.remove('alerta-alta', 'ok-bajo');
    if (excedente > 0) {
        excedenteElement.classList.add('alerta-alta'); 
    } else {
        excedenteElement.classList.add('ok-bajo');    
    }
}

/**
 * Función de utilidad para actualizar la interfaz de usuario con los resultados.
 */
function actualizarResultados(consumo, excedente, costoBruto, valorSubsidio, valorAPagar) {
    document.getElementById('consumo-estimado').textContent = Math.round(consumo);
    document.getElementById('excedente-kwh').textContent = Math.round(excedente);
    
    document.getElementById('costo-bruto').textContent = formatoMoneda(costoBruto);
    document.getElementById('valor-subsidio').textContent = formatoMoneda(valorSubsidio);
    document.getElementById('valor-a-pagar').textContent = formatoMoneda(valorAPagar);
}

/**
 * Función de utilidad para formatear un número a formato de moneda colombiana.
 */
function formatoMoneda(numero) {
    return numero.toLocaleString('es-CO', { 
        minimumFractionDigits: 2, 
        maximumFractionDigits: 2 
    });
}


// =================================================================
// 4. FUNCIONES DE GUARDADO (FIREBASE FIRESTORE)
// =================================================================

/**
 * Guarda el registro de la estimación en Firebase y actualiza la Lectura Anterior Base si es una factura.
 * @param {string} tipo - 'diario' o 'factura'.
 */
async function guardarRegistro(tipo) {
    // 1. Validar que se haya realizado un cálculo
    if (ultimaLecturaActual === 0) {
        mostrarMensaje('⚠️ Primero debes calcular la estimación.', 'error');
        return;
    }

    const coleccion = (tipo === 'diario') ? 'EstimacionesDiarias' : 'FacturasMensuales';
    let nombreRegistro = (tipo === 'diario') ? new Date().toLocaleString() : document.getElementById('nombreFactura').value;

    // 2. Validar el nombre de la factura si es el caso
    if (tipo === 'factura' && nombreRegistro.trim() === '') {
        mostrarMensaje('⚠️ Ingresa un nombre para la factura.', 'error');
        return;
    }
    
    // 3. Crear el objeto de datos
    const registroData = {
        nombre: nombreRegistro,
        fecha_registro: firebase.firestore.FieldValue.serverTimestamp(),
        tipo_registro: tipo,
        lectura_actual: ultimaLecturaActual,
        lectura_anterior: LECTURA_ANTERIOR_BASE, // ¡Usamos la base cargada/actualizada!
        consumo_total_kwh: Math.round(ultimoConsumoEstimado),
        excedente_kwh: Math.round(ultimoKwhNoSubsidiados),
        costo_energia_estimado: parseFloat(ultimoValorTotalAPagar.toFixed(2)),
        valor_subsidio: parseFloat(ultimoValorSubsidio.toFixed(2))
    };

    // 4. Guardar en Firestore
    try {
        await db.collection(coleccion).add(registroData);

        // 5. LÓGICA CLAVE: Si se guarda como Factura, actualizamos la base para el próximo mes
        if (tipo === 'factura') {
            await db.collection('Configuracion').doc('LecturaBase').set({
                valor: ultimaLecturaActual
            });
            LECTURA_ANTERIOR_BASE = ultimaLecturaActual; // Actualizar la variable local
            document.getElementById('lectura-anterior').textContent = LECTURA_ANTERIOR_BASE; // Actualizar la interfaz

            mostrarMensaje(`✅ Factura guardada y Lectura Anterior Base actualizada a ${ultimaLecturaActual}.`, 'exito');
        } else {
            mostrarMensaje(`✅ Registro (${tipo}) guardado exitosamente.`, 'exito');
        }

    } catch (error) {
        console.error("Error al escribir en Firestore:", error);
        mostrarMensaje('❌ Error al guardar. Revisa la consola y las reglas de Firebase.', 'error');
    }
}

/**
 * Muestra mensajes de estado al usuario.
 */
function mostrarMensaje(texto, tipo) {
    const elemento = document.getElementById('mensaje-guardado');
    elemento.textContent = texto;
    
    // Quita las clases anteriores y añade la clase del tipo de mensaje
    elemento.classList.remove('exito', 'error');
    elemento.classList.add(tipo);
    
    // Limpia el mensaje después de 5 segundos
    setTimeout(() => {
        elemento.textContent = '';
        elemento.classList.remove(tipo);
    }, 5000);
}