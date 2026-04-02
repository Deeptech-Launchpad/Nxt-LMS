import React from 'react';
import { useParams } from 'react-router-dom';
import BatchCreation from './BatchCreation';

// BatchEdit reuses BatchCreation wizard but pre-fills data for the batch :id
// BatchCreation should detect the presence of an id param in edit mode
const BatchEdit = () => {
  const { id } = useParams();
  return <BatchCreation editId={id} />;
};

export default BatchEdit;
