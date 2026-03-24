import React, { useState, useEffect } from 'react';
import { collection, query, onSnapshot, doc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { TutoringRequest, handleFirestoreError, OperationType } from '../types';

export default function ManagerView() {
  const [requests, setRequests] = useState<TutoringRequest[]>([]);
  const [selectedRooms, setSelectedRooms] = useState<Record<string, 'room1' | 'room2' | ''>>({});

  useEffect(() => {
    // Managers see all requests
    const qRequests = query(collection(db, 'requests'));
    const unsubRequests = onSnapshot(qRequests, (snapshot) => {
      setRequests(snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as TutoringRequest)));
    }, (error) => handleFirestoreError(error, OperationType.GET, 'requests', auth));

    return () => unsubRequests();
  }, []);

  const handleApprove = async (request: TutoringRequest) => {
    if (!request.id) return;
    const room = selectedRooms[request.id];
    if (!room) {
      alert('教室を選択してください');
      return;
    }
    
    try {
      await updateDoc(doc(db, 'requests', request.id), {
        status: 'approved',
        roomId: room,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `requests/${request.id}`, auth);
    }
  };

  const handleReject = async (request: TutoringRequest) => {
    if (!request.id) return;
    try {
      await updateDoc(doc(db, 'requests', request.id), {
        status: 'rejected',
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `requests/${request.id}`, auth);
    }
  };

  const handleComplete = async (request: TutoringRequest) => {
    if (!request.id) return;
    try {
      await updateDoc(doc(db, 'requests', request.id), {
        status: 'completed',
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `requests/${request.id}`, auth);
    }
  };

  const handleDelete = async (request: TutoringRequest) => {
    if (!request.id) return;
    if (!window.confirm('本当にこのリクエストを削除しますか？')) return;
    try {
      await deleteDoc(doc(db, 'requests', request.id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `requests/${request.id}`, auth);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending_teacher': return <span className="px-2 py-1 text-xs font-medium rounded-full bg-yellow-100 text-yellow-800">先生の承認待ち</span>;
      case 'pending_manager': return <span className="px-2 py-1 text-xs font-medium rounded-full bg-blue-100 text-blue-800">あなたの承認待ち</span>;
      case 'approved': return <span className="px-2 py-1 text-xs font-medium rounded-full bg-green-100 text-green-800">予約確定</span>;
      case 'rejected': return <span className="px-2 py-1 text-xs font-medium rounded-full bg-red-100 text-red-800">キャンセル/却下</span>;
      case 'completed': return <span className="px-2 py-1 text-xs font-medium rounded-full bg-gray-100 text-gray-800">受け取り済み</span>;
      default: return null;
    }
  };

  return (
    <div className="space-y-8">
      <div className="bg-white shadow sm:rounded-lg overflow-hidden">
        <div className="px-4 py-5 sm:px-6 border-b border-stone-200">
          <h3 className="text-lg leading-6 font-medium text-stone-900">ラーニングコモンズ利用リクエスト</h3>
        </div>
        <ul className="divide-y divide-stone-200">
          {requests.length === 0 ? (
            <li className="px-4 py-8 text-center text-stone-500">現在リクエストはありません</li>
          ) : (
            requests.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).map(req => (
              <li key={req.id} className="px-4 py-4 sm:px-6 hover:bg-stone-50 transition-colors">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex flex-col">
                    <p className="text-sm font-medium text-emerald-600 truncate">{req.subject}</p>
                    <p className="text-sm text-stone-500">
                      生徒: {req.studentName} / 先生: {req.teacherName}
                    </p>
                    <p className="text-sm text-stone-500 flex items-center mt-1">
                      {req.date} {req.startTime} - {req.endTime}
                      {req.roomId && <span className="ml-2 font-medium text-stone-900">({req.roomId === 'room1' ? '教室1' : '教室2'})</span>}
                    </p>
                  </div>
                  <div className="flex flex-col items-end space-y-2">
                    {getStatusBadge(req.status)}
                    
                    <div className="flex flex-wrap justify-end gap-2 mt-2">
                      {req.status === 'pending_manager' && (
                        <>
                          <select
                            value={selectedRooms[req.id!] || ''}
                            onChange={(e) => setSelectedRooms({ ...selectedRooms, [req.id!]: e.target.value as any })}
                            className="block w-32 pl-3 pr-10 py-1.5 text-xs border-stone-300 focus:outline-none focus:ring-emerald-500 focus:border-emerald-500 rounded-md border"
                          >
                            <option value="">教室を選択</option>
                            <option value="room1">教室1</option>
                            <option value="room2">教室2</option>
                          </select>
                          <button
                            onClick={() => handleApprove(req)}
                            className="inline-flex items-center px-2.5 py-1.5 border border-transparent text-xs font-medium rounded text-white bg-emerald-600 hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500"
                          >
                            承認する
                          </button>
                          <button
                            onClick={() => handleReject(req)}
                            className="inline-flex items-center px-2.5 py-1.5 border border-stone-300 shadow-sm text-xs font-medium rounded text-stone-700 bg-white hover:bg-stone-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500"
                          >
                            却下する
                          </button>
                        </>
                      )}
                      
                      {req.status === 'approved' && (
                        <button
                          onClick={() => handleComplete(req)}
                          className="inline-flex items-center px-2.5 py-1.5 border border-transparent text-xs font-medium rounded text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                        >
                          受け取り済みにする
                        </button>
                      )}

                      <button
                        onClick={() => handleDelete(req)}
                        className="inline-flex items-center px-2.5 py-1.5 border border-transparent text-xs font-medium rounded text-white bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
                      >
                        削除する
                      </button>
                    </div>
                  </div>
                </div>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}
