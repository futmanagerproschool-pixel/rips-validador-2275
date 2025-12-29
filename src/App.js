import React, { useState } from 'react';
import { saveAs } from 'file-saver';
// Importamos solo lo básico de Lucide para evitar errores de iconos faltantes
import { FileJson, Upload, Download, CheckCircle2, AlertTriangle, ShieldCheck, Trash2 } from 'lucide-react';

const ESTRUCTURAS = {
  US: ["tipoIdentificacion", "numIdentificacion", "codEps", "tipoUsuario", "apellido1", "apellido2", "nombre1", "nombre2", "edad", "unidadEdad", "codSexo", "codDepto", "codMunicipioResidencia", "codZonaTerritorialResidencia"],
  AC: ["numFactura", "codPrestador", "tipoIdentificacion", "numIdentificacion", "fechaInicioProcedimiento", "numAutorizacion", "codConsulta", "finalidad", "causaExterna", "codDxPpal", "codDxRel1", "codDxRel2", "codDxRel3", "tipoDxPpal", "vlrConsulta", "vlrCuota", "vlrNeto"],
  AP: ["numFactura", "codPrestador", "tipoIdentificacion", "numIdentificacion", "fechaInicioProcedimiento", "numAutorizacion", "codProcedimiento", "ambito", "finalidad", "personalAtiende", "codDxPpal", "codDxRel1", "codComplicacion", "formaRealizacion", "vlrProcedimiento"],
  AM: ["numFactura", "codPrestador", "tipoIdentificacion", "numIdentificacion", "numAutorizacion", "codMedicamento", "tipoMedicamento", "nombreGenerico", "formaFarmaceutica", "concentracion", "unidadMedida", "numUnidades", "vlrUnitario", "vlrTotal"],
  AT: ["numFactura", "codPrestador", "tipoIdentificacion", "numIdentificacion", "numAutorizacion", "tipoServicio", "codServicio", "nombreServicio", "cantidad", "vlrUnitario", "vlrTotal"],
  AF: ["codPrestador", "razonSocial", "tipoId", "numId", "numFactura", "fechaExpedicion", "fechaInicio", "fechaFinal", "codEntidad", "nombreEntidad", "numContrato", "planBeneficios", "numPoliza", "vlrCopago", "vlrComision", "vlrDescuentos", "vlrNeto"]
};

export default function App() {
  const [ripsJson, setRipsJson] = useState(null);
  const [logs, setLogs] = useState([]);

  const formatearFechaISO = (fechaStr) => {
    if (!fechaStr) return "";
    let limpia = fechaStr.split(' ')[0].replace(/\//g, '-').trim();
    const partes = limpia.split('-');
    if (partes.length === 3 && partes[0].length === 2) {
      return `${partes[2]}-${partes[1]}-${partes[0]}`;
    }
    return limpia;
  };

  const procesarArchivos = async (e) => {
    const files = Array.from(e.target.files);
    let mapaUsuarios = {};
    let afData = {};
    let inconsistencias = [];

    try {
      const fileUS = files.find(f => f.name.toUpperCase().startsWith("US"));
      if (!fileUS) return alert("El archivo US es obligatorio.");

      const textoUS = await fileUS.text();
      textoUS.split(/\r?\n/).filter(l => l.trim()).forEach(linea => {
        const valores = linea.split(/[| ,]/).map(v => v.trim());
        const u = {};
        ESTRUCTURAS.US.forEach((col, i) => u[col] = valores[i] || "");
        u.servicios = { consultas: [], procedimientos: [], medicamentos: [], otrosServicios: [] };
        mapaUsuarios[`${u.tipoIdentificacion}-${u.numIdentificacion}`] = u;
      });

      for (const file of files) {
        const pref = file.name.substring(0, 2).toUpperCase();
        if (!ESTRUCTURAS[pref] || pref === "US") continue;
        const contenido = await file.text();
        contenido.split(/\r?\n/).filter(l => l.trim()).forEach((linea, idx) => {
          const vals = linea.split(/[|,]/).map(v => v.trim());
          if (pref === "AF") { afData = { nit: vals[3], factura: vals[4] }; return; }
          const d = {};
          ESTRUCTURAS[pref].forEach((col, i) => {
            let v = vals[i] || "0";
            if (col.toLowerCase().includes('fecha')) v = formatearFechaISO(v);
            d[col] = v;
          });
          const key = `${d.tipoIdentificacion}-${d.numIdentificacion}`;
          if (mapaUsuarios[key]) {
            if (pref === "AC") mapaUsuarios[key].servicios.consultas.push(d);
            else if (pref === "AP") mapaUsuarios[key].servicios.procedimientos.push(d);
            else if (pref === "AM") mapaUsuarios[key].servicios.medicamentos.push(d);
            else if (pref === "AT") mapaUsuarios[key].servicios.otrosServicios.push(d);
          } else {
            inconsistencias.push(`${file.name}: Usuario ${key} no está en US`);
          }
        });
      }
      setRipsJson({
        numDocumentoIdObligado: afData.nit || "900000000",
        numFactura: afData.factura || "0",
        tipoNota: null,
        usuarios: Object.values(mapaUsuarios)
      });
      setLogs(inconsistencias);
    } catch (err) { alert("Error en el formato de archivos."); }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-8 font-sans">
      <div className="max-w-4xl mx-auto bg-white shadow-xl rounded-3xl overflow-hidden border border-slate-200">
        <div className="bg-indigo-700 p-8 text-white flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2"><ShieldCheck /> RIPS JSON Único</h1>
            <p className="opacity-80">Resolución 2275</p>
          </div>
          <button onClick={() => window.location.reload()} className="p-2 hover:bg-indigo-600 rounded-full"><Trash2 /></button>
        </div>
        <div className="p-8">
          <div className="border-4 border-dashed border-slate-100 rounded-3xl p-12 text-center mb-6">
            <Upload className="mx-auto text-slate-300 mb-4" size={48} />
            <input type="file" multiple onChange={procesarArchivos} className="text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100" />
          </div>
          {ripsJson && (
            <div className="space-y-4">
              <button 
                onClick={() => saveAs(new Blob([JSON.stringify(ripsJson, null, 2)], { type: "application/json" }), `RIPS_${ripsJson.numFactura}.json`)}
                className="w-full bg-indigo-600 text-white font-bold py-4 rounded-2xl flex items-center justify-center gap-2 hover:bg-indigo-700 shadow-lg"
              >
                <Download /> Descargar Archivo Único
              </button>
              {logs.length > 0 && (
                <div className="bg-amber-50 p-4 rounded-xl text-xs text-amber-700 border border-amber-100 max-h-32 overflow-auto">
                  <AlertTriangle size={14} className="inline mr-2"/> {logs.length} errores de identidad detectados.
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}